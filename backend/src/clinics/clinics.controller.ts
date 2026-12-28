import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ClinicsService } from './clinics.service';
import { CreateClinicDto, ListClinicsQueryDto, UpdateClinicDto } from './dto/clinic.dto';

@ApiTags('Clinics')
@Controller('clinics')
export class ClinicsController {
  constructor(private readonly clinicsService: ClinicsService) {}

  @Get()
  @ApiOperation({ summary: 'List clinics with server-side search, city/service filters, and pagination (C8)' })
  findAll(@Query() query: ListClinicsQueryDto) {
    return this.clinicsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of a single clinic including embedded opening hours' })
  findOne(@Param('id') id: string) {
    return this.clinicsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLINIC_STAFF)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a clinic (clinic_staff only)' })
  create(@Body() dto: CreateClinicDto) {
    return this.clinicsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLINIC_STAFF)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a clinic (clinic_staff only)' })
  update(@Param('id') id: string, @Body() dto: UpdateClinicDto) {
    return this.clinicsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLINIC_STAFF)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a clinic (clinic_staff only)' })
  remove(@Param('id') id: string) {
    return this.clinicsService.remove(id);
  }
}
