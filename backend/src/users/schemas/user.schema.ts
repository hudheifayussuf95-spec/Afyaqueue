import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { UserRole } from '../../common/enums/role.enum';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 100 })
  fullName: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({
    type: String,
    enum: Object.values(UserRole),
    default: UserRole.PATIENT,
    required: true,
  })
  role: UserRole;

  /**
   * Optional reference to a clinic when role === 'clinic_staff'.
   * Referenced (not embedded) because many staff members can belong to one clinic.
   */
  @Prop({ type: Types.ObjectId, ref: 'Clinic', default: null })
  clinicId?: Types.ObjectId | null;
}

export const UserSchema = SchemaFactory.createForClass(User);
