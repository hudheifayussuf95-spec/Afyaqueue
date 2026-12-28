import { Module } from '@nestjs/common';
import { BookingsModule } from '../bookings/bookings.module';
import { ImpactController } from './impact.controller';
import { ImpactService } from './impact.service';

@Module({
  imports: [BookingsModule],
  controllers: [ImpactController],
  providers: [ImpactService],
})
export class ImpactModule {}
