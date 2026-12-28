import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { BookingStatus, SlotStatus } from '../common/enums/booking-status.enum';
import { UserRole } from '../common/enums/role.enum';
import { Slot, SlotDocument } from '../slots/schemas/slot.schema';
import {
  CreateBookingDto,
  ListBookingsQueryDto,
  UpdateBookingNoteDto,
  UpdateBookingStatusDto,
} from './dto/booking.dto';
import { Booking, BookingDocument } from './schemas/booking.schema';

@Injectable()
export class BookingsService {
  constructor(
    @InjectModel(Booking.name) private readonly bookingModel: Model<BookingDocument>,
    @InjectModel(Slot.name) private readonly slotModel: Model<SlotDocument>,
  ) {}

  /**
   * Books a slot using an atomic conditional MongoDB update (`findOneAndUpdate` with `$expr`).
   * Even if many patients submit simultaneously for the last remaining capacity,
   * MongoDB's single-document write lock guarantees only one request increments `bookedCount`
   * while all losing requests receive 409 Conflict (A1, Q22).
   */
  async create(user: AuthUser, dto: CreateBookingDto): Promise<BookingDocument> {
    if (!Types.ObjectId.isValid(dto.slotId)) {
      throw new BadRequestException('Invalid slot ID');
    }

    const slotObjectId = new Types.ObjectId(dto.slotId);
    const patientObjectId = new Types.ObjectId(user.userId);

    const slotExists = await this.slotModel.findById(slotObjectId).lean().exec();
    if (!slotExists) {
      throw new NotFoundException('Appointment slot not found');
    }

    const isStaffAssisted =
      user.role === UserRole.CLINIC_STAFF && Boolean(dto.walkInPatientName?.trim());

    if (!isStaffAssisted) {
      const duplicate = await this.bookingModel
        .findOne({
          slotId: slotObjectId,
          patientId: patientObjectId,
          status: { $in: [BookingStatus.BOOKED, BookingStatus.CHECKED_IN] },
        })
        .lean()
        .exec();

      if (duplicate) {
        throw new ConflictException('You already have an active booking for this slot');
      }
    }

    // Atomic capacity reservation (A1): succeeds only if slot is OPEN and bookedCount < capacity
    const reservedSlot = await this.slotModel
      .findOneAndUpdate(
        {
          _id: slotObjectId,
          status: SlotStatus.OPEN,
          $expr: { $lt: ['$bookedCount', '$capacity'] },
        },
        { $inc: { bookedCount: 1 } },
        { new: true },
      )
      .exec();

    if (!reservedSlot) {
      throw new ConflictException('This slot is already full or closed');
    }

    if (reservedSlot.bookedCount >= reservedSlot.capacity) {
      await this.slotModel.updateOne(
        { _id: slotObjectId, bookedCount: { $gte: reservedSlot.capacity } },
        { $set: { status: SlotStatus.FULL } },
      );
    }

    try {
      const booking = await this.bookingModel.create({
        patientId: patientObjectId,
        clinicId: reservedSlot.clinicId,
        slotId: slotObjectId,
        queueNumber: reservedSlot.bookedCount,
        isWalkIn: isStaffAssisted,
        walkInPatientName: isStaffAssisted ? dto.walkInPatientName!.trim() : null,
        visitReason: dto.visitReason.trim(),
        status: BookingStatus.BOOKED,
        scheduledAt: reservedSlot.scheduledAt,
        checkedInAt: null,
        completedAt: null,
        waitTimeMinutes: null,
      });

      return this.bookingModel
        .findById(booking._id)
        .populate('clinicId', 'name city address')
        .populate('slotId', 'date startTime endTime serviceType capacity bookedCount status')
        .populate('patientId', 'fullName email')
        .exec() as Promise<BookingDocument>;
    } catch (error: any) {
      // Compensating rollback if booking insert failed (e.g., concurrent duplicate patient booking)
      await this.releaseSlotCapacity(slotObjectId);
      if (error?.code === 11000) {
        throw new ConflictException('You already have an active booking for this slot');
      }
      throw error;
    }
  }

  /**
   * Lists bookings with server-side filtering and pagination (C8).
   * Enforces ownership at the query level: patients can ONLY query their own records (C6, Q15).
   */
  async findAll(user: AuthUser, query: ListBookingsQueryDto) {
    const filter: FilterQuery<BookingDocument> = {};

    if (user.role === UserRole.PATIENT) {
      filter.patientId = new Types.ObjectId(user.userId);
    } else if (query.clinicId) {
      filter.clinicId = new Types.ObjectId(query.clinicId);
    }

    if (query.status) {
      filter.status = query.status;
    }

    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.bookingModel
        .find(filter)
        .populate('clinicId', 'name city address')
        .populate('slotId', 'date startTime endTime serviceType capacity bookedCount status')
        .populate('patientId', 'fullName email')
        .sort({ scheduledAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.bookingModel.countDocuments(filter).exec(),
    ]);

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  /**
   * Reads a single booking while strictly enforcing record ownership for patients (C6, Q15).
   */
  async findOne(id: string, user: AuthUser): Promise<BookingDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid booking ID');
    }

    const booking = await this.bookingModel
      .findById(id)
      .populate('clinicId', 'name city address')
      .populate('slotId', 'date startTime endTime serviceType capacity bookedCount status')
      .populate('patientId', 'fullName email')
      .exec();

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    this.assertCanAccessBooking(booking, user);
    return booking;
  }

  async updateNote(id: string, user: AuthUser, dto: UpdateBookingNoteDto): Promise<BookingDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid booking ID');
    }
    const booking = await this.bookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    this.assertCanAccessBooking(booking, user);

    if (booking.status !== BookingStatus.BOOKED) {
      throw new BadRequestException('Only BOOKED appointments can update visit notes');
    }

    booking.visitReason = dto.visitReason.trim();
    await booking.save();

    return this.findOne(id, user);
  }

  /**
   * Staff workflow transition: BOOKED -> CHECKED_IN -> COMPLETED (or NO_SHOW / CANCELLED).
   * Calculates observed wait time in minutes for the SDG 3.8 impact dashboard (A4).
   */
  async updateStatus(id: string, dto: UpdateBookingStatusDto): Promise<BookingDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid booking ID');
    }
    const booking = await this.bookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const previousStatus = booking.status;
    if (previousStatus === BookingStatus.CANCELLED || previousStatus === BookingStatus.COMPLETED) {
      throw new BadRequestException(`Cannot change status of a ${previousStatus} booking`);
    }

    const now = new Date();
    booking.status = dto.status;

    if (dto.status === BookingStatus.CHECKED_IN) {
      booking.checkedInAt = now;
      if (dto.waitTimeMinutes !== undefined) {
        booking.waitTimeMinutes = dto.waitTimeMinutes;
      } else {
        const diffMinutes = Math.round((now.getTime() - booking.scheduledAt.getTime()) / 60000);
        booking.waitTimeMinutes = Math.max(0, Math.min(240, diffMinutes));
      }
    } else if (dto.status === BookingStatus.COMPLETED) {
      if (!booking.checkedInAt) {
        booking.checkedInAt = now;
      }
      if (booking.waitTimeMinutes === null) {
        booking.waitTimeMinutes = dto.waitTimeMinutes ?? 10;
      }
      booking.completedAt = now;
    } else if (dto.status === BookingStatus.CANCELLED) {
      await this.releaseSlotCapacity(booking.slotId);
    }

    await booking.save();

    return this.bookingModel
      .findById(booking._id)
      .populate('clinicId', 'name city address')
      .populate('slotId', 'date startTime endTime serviceType capacity bookedCount status')
      .populate('patientId', 'fullName email')
      .exec() as Promise<BookingDocument>;
  }

  /**
   * Cancels a booking and atomically frees capacity on the associated slot.
   * Patients may only cancel their own bookings (C6).
   */
  async cancel(id: string, user: AuthUser): Promise<BookingDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid booking ID');
    }

    const booking = await this.bookingModel.findById(id).exec();
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    this.assertCanAccessBooking(booking, user);

    if (booking.status === BookingStatus.CANCELLED) {
      return this.findOne(id, user);
    }
    if (booking.status === BookingStatus.COMPLETED) {
      throw new BadRequestException('Completed appointments cannot be cancelled');
    }

    booking.status = BookingStatus.CANCELLED;
    await booking.save();
    await this.releaseSlotCapacity(booking.slotId);

    return this.findOne(id, user);
  }

  private assertCanAccessBooking(booking: BookingDocument, user: AuthUser): void {
    if (user.role === UserRole.CLINIC_STAFF) {
      return;
    }
    const ownerId =
      booking.patientId instanceof Types.ObjectId
        ? booking.patientId.toString()
        : (booking.patientId as any)?._id?.toString() ?? String(booking.patientId);

    if (ownerId !== user.userId) {
      throw new ForbiddenException('You are not allowed to access another patient’s booking');
    }
  }

  private async releaseSlotCapacity(slotId: Types.ObjectId): Promise<void> {
    const updated = await this.slotModel
      .findOneAndUpdate(
        { _id: slotId, bookedCount: { $gt: 0 } },
        { $inc: { bookedCount: -1 } },
        { new: true },
      )
      .exec();

    if (updated && updated.status === SlotStatus.FULL && updated.bookedCount < updated.capacity) {
      await this.slotModel.updateOne(
        { _id: slotId, status: SlotStatus.FULL },
        { $set: { status: SlotStatus.OPEN } },
      );
    }
  }
}
