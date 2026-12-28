import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { SlotStatus } from '../../common/enums/booking-status.enum';

export type SlotDocument = HydratedDocument<Slot>;

/**
 * Appointment time slots are stored in their own collection and referenced by Bookings
 * because a clinic creates thousands of slots over time (unbounded growth) and bookings
 * require atomic capacity updates on individual slot documents (C2, A1).
 */
@Schema({ timestamps: true, collection: 'slots' })
export class Slot {
  @Prop({ type: Types.ObjectId, ref: 'Clinic', required: true, index: true })
  clinicId: Types.ObjectId;

  @Prop({ required: true, match: /^\d{4}-\d{2}-\d{2}$/ })
  date: string;

  @Prop({ required: true, match: /^\d{2}:\d{2}$/ })
  startTime: string;

  @Prop({ required: true, match: /^\d{2}:\d{2}$/ })
  endTime: string;

  @Prop({ type: Date, required: true, index: true })
  scheduledAt: Date;

  @Prop({ required: true, trim: true, maxlength: 80 })
  serviceType: string;

  @Prop({ type: Number, required: true, min: 1, max: 50 })
  capacity: number;

  @Prop({ type: Number, default: 0, min: 0 })
  bookedCount: number;

  @Prop({
    type: String,
    enum: Object.values(SlotStatus),
    default: SlotStatus.OPEN,
    index: true,
  })
  status: SlotStatus;
}

export const SlotSchema = SchemaFactory.createForClass(Slot);
SlotSchema.index({ clinicId: 1, date: 1, startTime: 1 });
