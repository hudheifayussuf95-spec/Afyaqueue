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
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/role.enum';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { BookingsService } from './bookings.service';
import {
  CreateBookingDto,
  ListBookingsQueryDto,
  UpdateBookingNoteDto,
  UpdateBookingStatusDto,
} from './dto/booking.dto';

@ApiTags('Bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post()
  @Roles(UserRole.PATIENT, UserRole.CLINIC_STAFF)
  @ApiOperation({ summary: 'Book an appointment slot atomically (prevents double-booking last slot — A1)' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBookingDto) {
    return this.bookingsService.create(user, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List bookings with server-side pagination & filtering (patients only see their own — C6, C8)',
  })
  findAll(@CurrentUser() user: AuthUser, @Query() query: ListBookingsQueryDto) {
    return this.bookingsService.findAll(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a booking by ID (ownership enforced for patients — C6)' })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.bookingsService.findOne(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update visit note on your own BOOKED appointment' })
  updateNote(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateBookingNoteDto,
  ) {
    return this.bookingsService.updateNote(id, user, dto);
  }

  @Patch(':id/status')
  @Roles(UserRole.CLINIC_STAFF)
  @ApiOperation({ summary: 'Advance booking status: CHECKED_IN, COMPLETED, NO_SHOW, CANCELLED (clinic_staff only)' })
  updateStatus(@Param('id') id: string, @Body() dto: UpdateBookingStatusDto) {
    return this.bookingsService.updateStatus(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancel a booking and release slot capacity (ownership enforced — C6)' })
  cancel(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.bookingsService.cancel(id, user);
  }
}
