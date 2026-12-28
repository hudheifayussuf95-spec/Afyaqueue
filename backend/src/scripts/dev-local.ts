import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as bcrypt from 'bcryptjs';
import helmet from 'helmet';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { Booking, BookingSchema } from '../bookings/schemas/booking.schema';
import { Clinic, ClinicSchema } from '../clinics/schemas/clinic.schema';
import { BookingStatus, SlotStatus } from '../common/enums/booking-status.enum';
import { UserRole } from '../common/enums/role.enum';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter';
import { Slot, SlotSchema } from '../slots/schemas/slot.schema';
import { User, UserSchema } from '../users/schemas/user.schema';

function formatDateOffset(daysFromNow: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

async function seedMemoryDb(uri: string) {
  const conn = await mongoose.createConnection(uri).asPromise();
  const UserModel = conn.model(User.name, UserSchema);
  const ClinicModel = conn.model(Clinic.name, ClinicSchema);
  const SlotModel = conn.model(Slot.name, SlotSchema);
  const BookingModel = conn.model(Booking.name, BookingSchema);

  const clinics = await ClinicModel.insertMany([
    {
      name: 'Kibera Sunrise Community Clinic (Demo)',
      city: 'Nairobi',
      address: 'Plot 14, Olympic Road, Nairobi (Invented Address)',
      services: ['General Outpatient', 'Maternal & Child Checkup', 'Immunization'],
      openingHours: [
        { day: 'Mon-Fri', open: '08:00', close: '17:00' },
        { day: 'Sat', open: '08:30', close: '13:00' },
      ],
      averageConsultationMinutes: 15,
      isActive: true,
    },
    {
      name: 'Mathare Valley Health Post (Demo)',
      city: 'Nairobi',
      address: 'Block 4, Juja Lane, Nairobi (Invented Address)',
      services: ['General Outpatient', 'Routine Screening', 'Immunization'],
      openingHours: [
        { day: 'Mon-Fri', open: '07:30', close: '16:30' },
        { day: 'Sat', open: '09:00', close: '12:30' },
      ],
      averageConsultationMinutes: 20,
      isActive: true,
    },
    {
      name: 'Kondele Community Dispensary (Demo)',
      city: 'Kisumu',
      address: 'Market Avenue 22, Kisumu (Invented Address)',
      services: ['General Outpatient', 'Maternal & Child Checkup', 'Pharmacy Refill Queue'],
      openingHours: [{ day: 'Mon-Sat', open: '08:00', close: '16:00' }],
      averageConsultationMinutes: 15,
      isActive: true,
    },
    {
      name: 'Likoni Coastal Health Centre (Demo)',
      city: 'Mombasa',
      address: 'Ferry Approach 9, Mombasa (Invented Address)',
      services: ['General Outpatient', 'Routine Screening', 'Pharmacy Refill Queue'],
      openingHours: [{ day: 'Mon-Fri', open: '08:00', close: '17:00' }],
      averageConsultationMinutes: 15,
      isActive: true,
    },
  ]);

  const passwordHash = await bcrypt.hash('DemoPass123!', 10);
  const [, patientAmina, patientDavid, patientGrace] = await UserModel.insertMany([
    {
      fullName: 'Nurse Zainab Mwangi (Demo Staff)',
      email: 'staff.demo@afyaqueue.test',
      passwordHash,
      role: UserRole.CLINIC_STAFF,
      clinicId: clinics[0]._id,
    },
    {
      fullName: 'Amina Ochieng (Demo Patient)',
      email: 'amina.demo@afyaqueue.test',
      passwordHash,
      role: UserRole.PATIENT,
    },
    {
      fullName: 'David Kamau (Demo Patient)',
      email: 'david.demo@afyaqueue.test',
      passwordHash,
      role: UserRole.PATIENT,
    },
    {
      fullName: 'Grace Wanjiku (Demo Patient)',
      email: 'grace.demo@afyaqueue.test',
      passwordHash,
      role: UserRole.PATIENT,
    },
  ]);

  const dates = [formatDateOffset(0), formatDateOffset(1), formatDateOffset(2)];
  const slotTemplates = [
    { start: '08:30', end: '09:00', service: 'General Outpatient', capacity: 4 },
    { start: '09:30', end: '10:00', service: 'Maternal & Child Checkup', capacity: 3 },
    { start: '11:00', end: '11:30', service: 'Immunization', capacity: 2 },
    { start: '14:00', end: '14:30', service: 'General Outpatient', capacity: 1 },
  ];

  const slotDocs: any[] = [];
  for (const clinic of clinics) {
    for (const date of dates) {
      for (const tpl of slotTemplates) {
        slotDocs.push({
          clinicId: clinic._id,
          date,
          startTime: tpl.start,
          endTime: tpl.end,
          scheduledAt: new Date(`${date}T${tpl.start}:00.000Z`),
          serviceType: clinic.services.includes(tpl.service) ? tpl.service : clinic.services[0],
          capacity: tpl.capacity,
          bookedCount: 0,
          status: SlotStatus.OPEN,
        });
      }
    }
  }

  const createdSlots = await SlotModel.insertMany(slotDocs);

  await BookingModel.insertMany([
    {
      patientId: patientAmina._id,
      clinicId: clinics[0]._id,
      slotId: createdSlots[0]._id,
      queueNumber: 1,
      visitReason: 'Routine blood pressure check (demo)',
      status: BookingStatus.COMPLETED,
      scheduledAt: createdSlots[0].scheduledAt,
      checkedInAt: new Date(createdSlots[0].scheduledAt.getTime() + 8 * 60000),
      completedAt: new Date(createdSlots[0].scheduledAt.getTime() + 23 * 60000),
      waitTimeMinutes: 8,
    },
    {
      patientId: patientDavid._id,
      clinicId: clinics[0]._id,
      slotId: createdSlots[1]._id,
      queueNumber: 1,
      visitReason: 'Child vaccination schedule review (demo)',
      status: BookingStatus.CHECKED_IN,
      scheduledAt: createdSlots[1].scheduledAt,
      checkedInAt: new Date(createdSlots[1].scheduledAt.getTime() + 11 * 60000),
      completedAt: null,
      waitTimeMinutes: 11,
    },
    {
      patientId: patientAmina._id,
      clinicId: clinics[0]._id,
      slotId: createdSlots[4]._id,
      queueNumber: 1,
      visitReason: 'Follow-up wellness check (demo)',
      status: BookingStatus.BOOKED,
      scheduledAt: createdSlots[4].scheduledAt,
      checkedInAt: null,
      completedAt: null,
      waitTimeMinutes: null,
    },
    {
      patientId: patientGrace._id,
      clinicId: clinics[1]._id,
      slotId: createdSlots[12]._id,
      queueNumber: 1,
      visitReason: 'Routine health screening (demo)',
      status: BookingStatus.COMPLETED,
      scheduledAt: createdSlots[12].scheduledAt,
      checkedInAt: new Date(createdSlots[12].scheduledAt.getTime() + 14 * 60000),
      completedAt: new Date(createdSlots[12].scheduledAt.getTime() + 30 * 60000),
      waitTimeMinutes: 14,
    },
    {
      patientId: patientDavid._id,
      clinicId: clinics[2]._id,
      slotId: createdSlots[24]._id,
      queueNumber: 1,
      visitReason: 'Prescription pickup queue (demo)',
      status: BookingStatus.COMPLETED,
      scheduledAt: createdSlots[24].scheduledAt,
      checkedInAt: new Date(createdSlots[24].scheduledAt.getTime() + 9 * 60000),
      completedAt: new Date(createdSlots[24].scheduledAt.getTime() + 20 * 60000),
      waitTimeMinutes: 9,
    },
  ]);

  await SlotModel.updateMany(
    {
      _id: {
        $in: [
          createdSlots[0]._id,
          createdSlots[1]._id,
          createdSlots[4]._id,
          createdSlots[12]._id,
          createdSlots[24]._id,
        ],
      },
    },
    { $set: { bookedCount: 1 } },
  );

  await conn.close();
}

async function startLocal() {
  const mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri('afyaqueue_local');
  process.env.MONGODB_URI = uri;
  process.env.PORT = process.env.PORT || '4000';
  process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';
  process.env.JWT_ACCESS_SECRET =
    process.env.JWT_ACCESS_SECRET || 'local-dev-access-secret-afyaqueue';
  process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET || 'local-dev-refresh-secret-afyaqueue';

  console.log('In-memory MongoDB ready; seeding invented demo data...');
  await seedMemoryDb(uri);

  const { AppModule } = await import('../app.module');
  const app = await NestFactory.create(AppModule);
  app.use(helmet());
  app.enableCors({
    origin: process.env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('AfyaQueue API')
    .setDescription('Community Clinic Queue & Appointment Slot Booking API (SDG 3.8)')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  const port = Number(process.env.PORT);
  await app.listen(port);
  console.log(`AfyaQueue local API running on http://localhost:${port}/api (Swagger: /api/docs)`);

  const shutdown = async () => {
    await app.close();
    await mongoServer.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startLocal().catch((err) => {
  console.error('Local startup failed:', err);
  process.exit(1);
});
