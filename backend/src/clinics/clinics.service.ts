import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { CreateClinicDto, ListClinicsQueryDto, UpdateClinicDto } from './dto/clinic.dto';
import { Clinic, ClinicDocument } from './schemas/clinic.schema';

@Injectable()
export class ClinicsService {
  constructor(@InjectModel(Clinic.name) private readonly clinicModel: Model<ClinicDocument>) {}

  async create(dto: CreateClinicDto): Promise<ClinicDocument> {
    const clinic = new this.clinicModel({
      ...dto,
      openingHours: dto.openingHours ?? [
        { day: 'Mon-Fri', open: '08:00', close: '17:00' },
        { day: 'Sat', open: '08:30', close: '13:00' },
      ],
    });
    return clinic.save();
  }

  async findAll(query: ListClinicsQueryDto) {
    const filter: FilterQuery<ClinicDocument> = { isActive: true };

    if (query.city?.trim()) {
      filter.city = new RegExp(`^${this.escapeRegex(query.city.trim())}$`, 'i');
    }

    if (query.service?.trim()) {
      filter.services = new RegExp(this.escapeRegex(query.service.trim()), 'i');
    }

    if (query.search?.trim()) {
      const rx = new RegExp(this.escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ name: rx }, { city: rx }, { address: rx }, { services: rx }];
    }

    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.clinicModel.find(filter).sort({ name: 1 }).skip(skip).limit(limit).lean().exec(),
      this.clinicModel.countDocuments(filter).exec(),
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

  async findOne(id: string): Promise<ClinicDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid clinic ID');
    }
    const clinic = await this.clinicModel.findById(id).exec();
    if (!clinic) {
      throw new NotFoundException('Clinic not found');
    }
    return clinic;
  }

  async update(id: string, dto: UpdateClinicDto): Promise<ClinicDocument> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid clinic ID');
    }
    const clinic = await this.clinicModel
      .findByIdAndUpdate(id, { $set: dto }, { new: true, runValidators: true })
      .exec();
    if (!clinic) {
      throw new NotFoundException('Clinic not found');
    }
    return clinic;
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid clinic ID');
    }
    const deleted = await this.clinicModel.findByIdAndDelete(id).exec();
    if (!deleted) {
      throw new NotFoundException('Clinic not found');
    }
    return { deleted: true, id };
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
