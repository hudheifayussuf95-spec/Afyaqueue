import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { BookingsService } from '../../src/bookings/bookings.service';
import { BookingStatus, SlotStatus } from '../../src/common/enums/booking-status.enum';
import { UserRole } from '../../src/common/enums/role.enum';

describe('BookingsService (unit)', () => {
  let service: BookingsService;
  let bookingModel: any;
  let slotModel: any;

  const patientAId = new Types.ObjectId();
  const patientBId = new Types.ObjectId();
  const clinicId = new Types.ObjectId();
  const slotId = new Types.ObjectId();
  const bookingId = new Types.ObjectId();

  beforeEach(() => {
    bookingModel = {
      findOne: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      find: jest.fn(),
      countDocuments: jest.fn(),
    };
    slotModel = {
      findById: jest.fn(),
      findOneAndUpdate: jest.fn(),
      updateOne: jest.fn(),
    };

    service = new BookingsService(bookingModel, slotModel);
  });

  it('throws 409 Conflict when atomic conditional slot update finds no remaining capacity (A1)', async () => {
    slotModel.findById.mockReturnValue({
      lean: () => ({ exec: jest.fn().mockResolvedValue({ _id: slotId, capacity: 1, bookedCount: 1 }) }),
    });
    bookingModel.findOne.mockReturnValue({
      lean: () => ({ exec: jest.fn().mockResolvedValue(null) }),
    });
    slotModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });

    await expect(
      service.create(
        {
          userId: patientAId.toString(),
          email: 'a@test.com',
          fullName: 'Patient A',
          role: UserRole.PATIENT,
        },
        { slotId: slotId.toString(), visitReason: 'Routine checkup' },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks Patient B from reading Patient A’s booking with 403 Forbidden (C6 / Q15)', async () => {
    const populateChain = {
      populate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue({
        _id: bookingId,
        patientId: patientAId,
        clinicId,
        slotId,
        status: BookingStatus.BOOKED,
      }),
    };
    bookingModel.findById.mockReturnValue(populateChain);

    await expect(
      service.findOne(bookingId.toString(), {
        userId: patientBId.toString(),
        email: 'b@test.com',
        fullName: 'Patient B',
        role: UserRole.PATIENT,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows clinic_staff to read any patient booking', async () => {
    const expected = {
      _id: bookingId,
      patientId: patientAId,
      clinicId,
      slotId,
      status: BookingStatus.BOOKED,
    };
    const populateChain = {
      populate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(expected),
    };
    bookingModel.findById.mockReturnValue(populateChain);

    const res = await service.findOne(bookingId.toString(), {
      userId: new Types.ObjectId().toString(),
      email: 'staff@test.com',
      fullName: 'Staff User',
      role: UserRole.CLINIC_STAFF,
    });

    expect(res).toEqual(expected);
  });

  it('records checkedInAt and waitTimeMinutes when staff checks a patient in (A4)', async () => {
    const saveMock = jest.fn().mockResolvedValue(undefined);
    const doc = {
      _id: bookingId,
      patientId: patientAId,
      clinicId,
      slotId,
      status: BookingStatus.BOOKED,
      scheduledAt: new Date(Date.now() - 12 * 60000),
      checkedInAt: null,
      completedAt: null,
      waitTimeMinutes: null,
      save: saveMock,
    };

    const populateChain = {
      populate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(doc),
    };

    bookingModel.findById
      .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(doc) })
      .mockReturnValueOnce(populateChain);

    await service.updateStatus(bookingId.toString(), {
      status: BookingStatus.CHECKED_IN,
      waitTimeMinutes: 12,
    });

    expect(doc.status).toBe(BookingStatus.CHECKED_IN);
    expect(doc.waitTimeMinutes).toBe(12);
    expect(doc.checkedInAt).toBeInstanceOf(Date);
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it('cancels a booking and re-opens a FULL slot when capacity is freed', async () => {
    const saveMock = jest.fn().mockResolvedValue(undefined);
    const doc = {
      _id: bookingId,
      patientId: patientAId,
      clinicId,
      slotId,
      status: BookingStatus.BOOKED,
      save: saveMock,
    };

    const populateChain = {
      populate: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue({ ...doc, status: BookingStatus.CANCELLED }),
    };

    bookingModel.findById
      .mockReturnValueOnce({ exec: jest.fn().mockResolvedValue(doc) })
      .mockReturnValueOnce(populateChain);

    slotModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: slotId,
        capacity: 1,
        bookedCount: 0,
        status: SlotStatus.FULL,
      }),
    });
    slotModel.updateOne.mockResolvedValue({ modifiedCount: 1 });

    await service.cancel(bookingId.toString(), {
      userId: patientAId.toString(),
      email: 'a@test.com',
      fullName: 'Patient A',
      role: UserRole.PATIENT,
    });

    expect(doc.status).toBe(BookingStatus.CANCELLED);
    expect(slotModel.updateOne).toHaveBeenCalledWith(
      { _id: slotId, status: SlotStatus.FULL },
      { $set: { status: SlotStatus.OPEN } },
    );
  });
});
