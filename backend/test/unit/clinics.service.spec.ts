import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ClinicsService } from '../../src/clinics/clinics.service';

describe('ClinicsService (unit)', () => {
  let service: ClinicsService;
  let clinicModel: any;

  beforeEach(() => {
    clinicModel = {
      find: jest.fn(),
      countDocuments: jest.fn(),
      findById: jest.fn(),
    };
    service = new ClinicsService(clinicModel);
  });

  it('returns server-side paginated clinics with totalPages metadata (C8)', async () => {
    const queryChain = {
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue([{ name: 'Kibera Demo Clinic', city: 'Nairobi' }]),
    };
    clinicModel.find.mockReturnValue(queryChain);
    clinicModel.countDocuments.mockReturnValue({ exec: jest.fn().mockResolvedValue(12) });

    const res = await service.findAll({ page: 2, limit: 5, city: 'Nairobi' });

    expect(queryChain.skip).toHaveBeenCalledWith(5);
    expect(queryChain.limit).toHaveBeenCalledWith(5);
    expect(res.meta).toEqual({ total: 12, page: 2, limit: 5, totalPages: 3 });
  });

  it('throws 400 BadRequestException for malformed clinic ObjectId', async () => {
    await expect(service.findOne('not-a-valid-id')).rejects.toThrow(BadRequestException);
  });

  it('throws 404 NotFoundException when clinic does not exist', async () => {
    clinicModel.findById.mockReturnValue({ exec: jest.fn().mockResolvedValue(null) });
    await expect(service.findOne(new Types.ObjectId().toString())).rejects.toThrow(
      NotFoundException,
    );
  });
});
