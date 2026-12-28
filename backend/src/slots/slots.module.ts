import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClinicsModule } from '../clinics/clinics.module';
import { Slot, SlotSchema } from './schemas/slot.schema';
import { SlotsController } from './slots.controller';
import { SlotsService } from './slots.service';

@Module({
  imports: [
    ClinicsModule,
    MongooseModule.forFeature([{ name: Slot.name, schema: SlotSchema }]),
  ],
  controllers: [SlotsController],
  providers: [SlotsService],
  exports: [SlotsService, MongooseModule],
})
export class SlotsModule {}
