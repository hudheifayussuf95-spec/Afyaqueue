import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { BookingStatus } from '../../common/enums/booking-status.enum';

export type BookingDocument = HydratedDocument<Booking>;

/**
 * Bookings reference User (patient), Clinic, and Slot so records stay normalized
 * and can grow to tens of thousands of appointments without hitting document size limits (C2).
 */
@Schema({ timestamps: true, collection: 'bookings' })
export class Booking {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true })
  patientId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Clinic', required: true })
  clinicId: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Slot', required: true })
  slotId: Types.ObjectId;

  @Prop({ type: Number, required: true, min: 1 })
  queueNumber: number;

  /**
   * Optional patient name recorded when clinic_staff creates a walk-in booking on someone's behalf.
   */
  @Prop({ type: Boolean, default: false })
  isWalkIn: boolean;

  @Prop({ type: String, trim: true, maxlength: 100, default: null })
  walkInPatientName: string | null;

  @Prop({
    required: true,
    trim: true,
    minlength: 3,
    maxlength: 200,
    default: 'General appointment',
  })
  visitReason: string;

  @Prop({
    type: String,
    enum: Object.values(BookingStatus),
    default: BookingStatus.BOOKED,
    required: true,
  })
  status: BookingStatus;

  /**
   * Denormalized from Slot.scheduledAt so queue lists and impact queries sort
   * directly on an indexed field without an extra join (A2, Q23).
   */
  @Prop({ type: Date, required: true })
  scheduledAt: Date;

  @Prop({ type: Date, default: null })
  checkedInAt: Date | null;

  @Prop({ type: Date, default: null })
  completedAt: Date | null;

  /**
   * Measured wait time (in minutes) recorded when clinic staff checks the patient in.
   * Aggregated by ImpactService to measure SDG 3.8 queue wait-time reduction (A4).
   */
  @Prop({ type: Number, default: null, min: 0 })
  waitTimeMinutes: number | null;
}

export const BookingSchema = SchemaFactory.createForClass(Booking);

// Compound index following the ESR rule (Equality: clinicId, status -> Sort/Range: scheduledAt) (A2)
BookingSchema.index(
  { clinicId: 1, status: 1, scheduledAt: -1 },
  { name: 'idx_clinic_status_scheduledAt' },
);

// Supports fast "My Bookings" patient lookups sorted by newest scheduled time
BookingSchema.index({ patientId: 1, scheduledAt: -1 }, { name: 'idx_patient_scheduledAt' });

// Prevents a single patient from holding two active self-bookings on the same slot
// (allows clinic_staff to book multiple distinct walk-in patients into the same slot)
BookingSchema.index(
  { slotId: 1, patientId: 1 },
  {
    unique: true,
    name: 'uniq_active_patient_slot',
    partialFilterExpression: {
      isWalkIn: false,
      status: { $in: [BookingStatus.BOOKED, BookingStatus.CHECKED_IN] },
    },
  },
);
