import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { UserRole } from '../common/enums/role.enum';
import { UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { RefreshToken, RefreshTokenDocument } from './schemas/refresh-token.schema';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
    clinicId: string | null;
  };
}

@Injectable()
export class AuthService {
  private readonly refreshTtlMs: number;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshTokenDocument>,
  ) {
    const days = Number(this.configService.get<string>('JWT_REFRESH_TTL_DAYS') || 7);
    this.refreshTtlMs = (Number.isFinite(days) && days > 0 ? days : 7) * 24 * 60 * 60 * 1000;
  }

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private serializeUser(user: UserDocument) {
    return {
      id: user._id.toString(),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      clinicId: user.clinicId ? user.clinicId.toString() : null,
    };
  }

  private async issueTokenPair(user: UserDocument, existingFamilyId?: string): Promise<AuthResponse> {
    const payload = {
      sub: user._id.toString(),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      clinicId: user.clinicId ? user.clinicId.toString() : null,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const rawRefreshToken = randomBytes(48).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);
    const familyId = existingFamilyId ?? randomUUID();

    await this.refreshTokenModel.create({
      userId: new Types.ObjectId(user._id.toString()),
      tokenHash,
      familyId,
      expiresAt: new Date(Date.now() + this.refreshTtlMs),
      revokedAt: null,
      replacedByTokenHash: null,
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: this.serializeUser(user),
    };
  }

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const existing = await this.usersService.findByEmailWithPassword(dto.email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.usersService.create({
      fullName: dto.fullName,
      email: dto.email,
      passwordHash,
      role: dto.role ?? UserRole.PATIENT,
      clinicId: dto.clinicId ?? null,
    });

    return this.issueTokenPair(user);
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.issueTokenPair(user);
  }

  /**
   * Rotates a valid refresh token. If an already-revoked token is presented,
   * we treat it as token theft (reuse detection) and revoke the entire session family (A3).
   */
  async refresh(rawRefreshToken: string): Promise<AuthResponse> {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.refreshTokenModel.findOne({ tokenHash }).exec();

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (stored.revokedAt) {
      // Reuse of an old/rotated token detected -> revoke every token in this family immediately
      await this.refreshTokenModel.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      throw new UnauthorizedException(
        'Refresh token reuse detected. All sessions in this family have been revoked.',
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      stored.revokedAt = new Date();
      await stored.save();
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = await this.usersService.findById(stored.userId.toString());
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }

    const nextPair = await this.issueTokenPair(user, stored.familyId);
    const nextHash = this.hashToken(nextPair.refreshToken);

    stored.revokedAt = new Date();
    stored.replacedByTokenHash = nextHash;
    await stored.save();

    return nextPair;
  }

  async logout(rawRefreshToken: string): Promise<{ message: string }> {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.refreshTokenModel.findOne({ tokenHash }).exec();

    if (stored) {
      await this.refreshTokenModel.updateMany(
        { familyId: stored.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }

    return { message: 'Logged out successfully' };
  }

  async getMe(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return this.serializeUser(user);
  }
}
