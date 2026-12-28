import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ImpactService } from './impact.service';

@ApiTags('Impact')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('impact')
export class ImpactController {
  constructor(private readonly impactService: ImpactService) {}

  @Get('summary')
  @ApiOperation({
    summary:
      'SDG 3.8 impact metrics computed via MongoDB aggregation pipeline (authenticated users only — A4)',
  })
  getSummary() {
    return this.impactService.getSummary();
  }
}
