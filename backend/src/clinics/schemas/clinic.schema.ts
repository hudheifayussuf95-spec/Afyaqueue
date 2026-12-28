import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ClinicDocument = HydratedDocument<Clinic>;

/**
 * Embedded subdocument: opening hours belong strictly to one clinic,
 * are bounded (max 7 days), and are always rendered alongside the clinic card (C2 / Q7).
 */
@Schema({ _id: false })
export class OpeningHour {
  @Prop({ required: true, trim: true })
  day: string;

  @Prop({ required: true, trim: true })
  open: string;

  @Prop({ required: true, trim: true })
  close: string;
}

export const OpeningHourSchema = SchemaFactory.createForClass(OpeningHour);

@Schema({ timestamps: true, collection: 'clinics' })
export class Clinic {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 120 })
  name: string;

  @Prop({ required: true, trim: true, index: true })
  city: string;

  @Prop({ required: true, trim: true, maxlength: 200 })
  address: string;

  @Prop({ type: [String], default: ['General Outpatient'], required: true })
  services: string[];

  @Prop({ type: [OpeningHourSchema], default: [] })
  openingHours: OpeningHour[];

  @Prop({ type: Number, default: 15, min: 5, max: 120 })
  averageConsultationMinutes: number;

  @Prop({ type: Boolean, default: true, index: true })
  isActive: boolean;
}

export const ClinicSchema = SchemaFactory.createForClass(Clinic);
ClinicSchema.index({ city: 1, isActive: 1, name: 1 });
