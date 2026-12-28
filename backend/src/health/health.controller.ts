import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';

@ApiTags('Health')
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  @Get()
  @ApiOperation({ summary: 'Check API liveness and MongoDB database connectivity (A9)' })
  async check() {
    const readyState = this.connection.readyState;
    const isConnected = readyState === 1;

    if (!isConnected) {
      throw new ServiceUnavailableException({
        status: 'degraded',
        database: 'disconnected',
        readyState,
      });
    }

    // Active ping to verify the database responds, not just cached socket state
    await this.connection.db?.admin().ping();

    return {
      status: 'ok',
      service: 'afyaqueue-api',
      database: 'connected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
