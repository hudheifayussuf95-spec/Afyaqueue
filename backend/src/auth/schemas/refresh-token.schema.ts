import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RefreshTokenDocument = HydratedDocument<RefreshToken>;

/**
 * Stores SHA-256 hashes of opaque refresh tokens grouped by familyId to support
 * refresh token rotation, logout revocation, and stolen-token reuse detection (A3).
 */
@Schema({ timestamps: true, collection: 'refresh_tokens' })
export class RefreshToken {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, unique: true, index: true })
  tokenHash: string;

  @Prop({ required: true, index: true })
  familyId: string;

  @Prop({ required: true, type: Date })
  expiresAt: Date;

  @Prop({ type: Date, default: null })
  revokedAt: Date | null;

  @Prop({ type: String, default: null })
  replacedByTokenHash: string | null;
}

export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);
// Automatically purge expired refresh token records after expiry
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
