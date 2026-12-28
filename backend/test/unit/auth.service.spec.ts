import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { AuthService } from '../../src/auth/auth.service';
import { UserRole } from '../../src/common/enums/role.enum';

describe('AuthService (unit)', () => {
  let service: AuthService;
  let usersService: any;
  let jwtService: any;
  let configService: any;
  let refreshTokenModel: any;

  beforeEach(() => {
    usersService = {
      findByEmailWithPassword: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };
    configService = {
      get: jest.fn().mockReturnValue('7'),
    };
    refreshTokenModel = {
      create: jest.fn().mockResolvedValue({}),
      findOne: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    };

    service = new AuthService(
      usersService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      refreshTokenModel,
    );
  });

  it('rejects duplicate email registration with 409 Conflict', async () => {
    usersService.findByEmailWithPassword.mockResolvedValue({ _id: new Types.ObjectId() });

    await expect(
      service.register({
        fullName: 'Amina Demo',
        email: 'amina@afyaqueue.test',
        password: 'Password123!',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('hashes passwords before storing a new user and issues token pair', async () => {
    const userId = new Types.ObjectId();
    usersService.findByEmailWithPassword.mockResolvedValue(null);
    usersService.create.mockImplementation(async (data: any) => ({
      _id: userId,
      fullName: data.fullName,
      email: data.email,
      role: data.role,
      clinicId: null,
      passwordHash: data.passwordHash,
    }));

    const result = await service.register({
      fullName: 'Amina Demo',
      email: 'amina@afyaqueue.test',
      password: 'Password123!',
      role: UserRole.PATIENT,
    });

    const passedHash = usersService.create.mock.calls[0][0].passwordHash;
    expect(passedHash).not.toBe('Password123!');
    expect(await bcrypt.compare('Password123!', passedHash)).toBe(true);
    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.refreshToken).toBeTruthy();
    expect(refreshTokenModel.create).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid password on login with 401 Unauthorized', async () => {
    const passwordHash = await bcrypt.hash('CorrectPass123!', 10);
    usersService.findByEmailWithPassword.mockResolvedValue({
      _id: new Types.ObjectId(),
      email: 'amina@afyaqueue.test',
      passwordHash,
      role: UserRole.PATIENT,
    });

    await expect(
      service.login({ email: 'amina@afyaqueue.test', password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('detects reuse of an already-rotated refresh token and revokes the entire token family (A3)', async () => {
    refreshTokenModel.findOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        userId: new Types.ObjectId(),
        familyId: 'family-123',
        revokedAt: new Date(Date.now() - 5000),
        expiresAt: new Date(Date.now() + 60000),
      }),
    });

    await expect(service.refresh('replayed-old-token')).rejects.toThrow(UnauthorizedException);

    expect(refreshTokenModel.updateMany).toHaveBeenCalledWith(
      { familyId: 'family-123', revokedAt: null },
      expect.objectContaining({ $set: expect.objectContaining({ revokedAt: expect.any(Date) }) }),
    );
  });
});
