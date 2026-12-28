import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ImpactService } from './impact.service';

@ApiTags('Impact')
@Controller('impact')
export class ImpactController {
  constructor(private readonly impactService: ImpactService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'SDG 3.8 impact metrics computed via MongoDB aggregation pipeline (avg wait time & completion rate — A4)',
  })
  getSummary() {
    return this.impactService.getSummary();
  }
}
