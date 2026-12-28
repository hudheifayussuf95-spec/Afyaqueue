import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { ClinicsService } from '../clinics/clinics.service';
import { SlotStatus } from '../common/enums/booking-status.enum';
import { CreateSlotDto, ListSlotsQueryDto, UpdateSlotDto } from './dto/slot.dto';
import { Slot, SlotDocument } from './schemas/slot.schema';

@Injectable()
export class SlotsService {
  constructor(
    @InjectModel(Slot.name) private readonly slotModel: Model<SlotDocument>,
    private readonly clinicsService: ClinicsService,
  ) {}

  async create(dto: CreateSlotDto): Promise<SlotDocument> {
    // Ensure referenced clinic exists
    await this.clinicsService.findOne(dto.clinicId);

    if (dto.endTime <= dto.startTime) {
      throw new BadRequestException('endTime must be later than startTime');
    }

    const scheduledAt = new Date(`${dto.date}T${dto.startTime}:00.000Z`);
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('Invalid date or startTime');
    }

    const slot = new this.slotModel({
      clinicId: new Types.ObjectId(dto.clinicId),
      date: dto.date,
      startTime: dto.startTime,
      endTime: dto.endTime,
      scheduledAt,
      serviceType: dto.serviceType.trim(),
      capacity: dto.capacity,
      bookedCount: 0,
      status: SlotStatus.OPEN,
    });

    return slot.save();
  }

  async findAll(query: ListSlotsQueryDto) {
    const filter: FilterQuery<SlotDocument> = {};

    if (query.clinicId) {
      filter.clinicId = new Types.ObjectId(query.clinicId);
    }
    if (query.date) {
      filter.date = query.date;
    }
    if (query.onlyAvailable) {
      filter.status = SlotStatus.OPEN;
      filter.$expr = { $lt: ['$bookedCount', '$capacity'] };
    }

    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.slotModel
        .find(filter)
        .populate('clinicId', 'name city address')
        .sort({ date: 1, startTime: 1 })
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.slotModel.countDocuments(filter).exec(),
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

  async findOne(id: string): Promise<SlotDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid slot ID');
    }
    const slot = await this.slotModel.findById(id).populate('clinicId', 'name city address').exec();
    if (!slot) {
      throw new NotFoundException('Slot not found');
    }
    return slot;
  }

  async update(id: string, dto: UpdateSlotDto): Promise<SlotDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid slot ID');
    }
    const slot = await this.slotModel.findById(id).exec();
    if (!slot) {
      throw new NotFoundException('Slot not found');
    }

    if (dto.capacity !== undefined) {
      if (dto.capacity < slot.bookedCount) {
        throw new BadRequestException(
          `Capacity cannot be smaller than current bookedCount (${slot.bookedCount})`,
        );
      }
      slot.capacity = dto.capacity;
      if (slot.status !== SlotStatus.CLOSED) {
        slot.status = slot.bookedCount >= slot.capacity ? SlotStatus.FULL : SlotStatus.OPEN;
      }
    }

    if (dto.status !== undefined) {
      slot.status = dto.status;
    }

    if (dto.serviceType !== undefined) {
      slot.serviceType = dto.serviceType.trim();
    }

    return slot.save();
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid slot ID');
    }
    const slot = await this.slotModel.findById(id).exec();
    if (!slot) {
      throw new NotFoundException('Slot not found');
    }
    if (slot.bookedCount > 0) {
      throw new BadRequestException('Cannot delete a slot that already has active bookings');
    }
    await this.slotModel.findByIdAndDelete(id).exec();
    return { deleted: true, id };
  }
}
