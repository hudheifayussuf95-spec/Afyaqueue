import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.use(helmet());

  const corsOrigin = configService.get<string>('CORS_ORIGIN') || 'http://localhost:5173';
  app.enableCors({
    origin: corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
  });

  app.setGlobalPrefix('api');

  // C4: Global validation rejects unknown fields and coerces query/body DTOs safely
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // C4 & A9: Unified JSON error response with X-Request-Id correlation
  app.useGlobalFilters(new AllExceptionsFilter());

  // C10: Interactive Swagger OpenAPI documentation at /api/docs
  const swaggerConfig = new DocumentBuilder()
    .setTitle('AfyaQueue API')
    .setDescription(
      'Community Clinic Queue & Appointment Slot Booking API (SDG 3.8). Built with NestJS, MongoDB, JWT rotation, RBAC, and atomic slot booking.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(configService.get<string>('PORT') || 4000);
  await app.listen(port);
  console.log(`AfyaQueue API running on http://localhost:${port}/api (Swagger: /api/docs)`);
}

bootstrap();
