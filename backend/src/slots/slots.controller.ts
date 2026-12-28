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
import { CreateSlotDto, ListSlotsQueryDto, UpdateSlotDto } from './dto/slot.dto';
import { SlotsService } from './slots.service';

@ApiTags('Slots')
@Controller('slots')
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  @Get()
  @ApiOperation({ summary: 'List clinic appointment slots with filters and pagination' })
  findAll(@Query() query: ListSlotsQueryDto) {
    return this.slotsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single appointment slot by ID' })
  findOne(@Param('id') id: string) {
    return this.slotsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLINIC_STAFF)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create an appointment slot (clinic_staff only)' })
  create(@Body() dto: CreateSlotDto) {
    return this.slotsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLINIC_STAFF)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update slot capacity or status (clinic_staff only)' })
  update(@Param('id') id: string, @Body() dto: UpdateSlotDto) {
    return this.slotsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CLINIC_STAFF)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete an unbooked slot (clinic_staff only)' })
  remove(@Param('id') id: string) {
    return this.slotsService.remove(id);
  }
}
