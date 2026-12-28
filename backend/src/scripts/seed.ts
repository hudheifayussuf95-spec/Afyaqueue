import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Booking, BookingSchema } from '../bookings/schemas/booking.schema';
import { Clinic, ClinicSchema } from '../clinics/schemas/clinic.schema';
import { BookingStatus, SlotStatus } from '../common/enums/booking-status.enum';
import { UserRole } from '../common/enums/role.enum';
import { Slot, SlotSchema } from '../slots/schemas/slot.schema';
import { User, UserSchema } from '../users/schemas/user.schema';

function formatDateOffset(daysFromNow: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

async function seed() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/afyaqueue';
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB for seeding: ${uri.replace(/\/\/.*@/, '//***@')}`);

  const UserModel = mongoose.model(User.name, UserSchema);
  const ClinicModel = mongoose.model(Clinic.name, ClinicSchema);
  const SlotModel = mongoose.model(Slot.name, SlotSchema);
  const BookingModel = mongoose.model(Booking.name, BookingSchema);

  // Clear existing demo data for clean repeatable seeding (invented data only)
  await Promise.all([
    BookingModel.deleteMany({}),
    SlotModel.deleteMany({}),
    ClinicModel.deleteMany({}),
    UserModel.deleteMany({}),
  ]);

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

  const [staffUser, patientAmina, patientDavid, patientGrace] = await UserModel.insertMany([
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

  const today = formatDateOffset(0);
  const tomorrow = formatDateOffset(1);
  const dayAfter = formatDateOffset(2);

  const slotTemplates = [
    { start: '08:30', end: '09:00', service: 'General Outpatient', capacity: 4 },
    { start: '09:30', end: '10:00', service: 'Maternal & Child Checkup', capacity: 3 },
    { start: '11:00', end: '11:30', service: 'Immunization', capacity: 2 },
    { start: '14:00', end: '14:30', service: 'General Outpatient', capacity: 1 }, // Great for testing last-slot booking!
  ];

  const slotDocs: any[] = [];
  for (const clinic of clinics) {
    for (const date of [today, tomorrow, dayAfter]) {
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

  // Seed realistic invented bookings (completed, checked-in, booked, cancelled) so Impact Dashboard is populated
  const sampleBookings = [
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
    {
      patientId: patientGrace._id,
      clinicId: clinics[3]._id,
      slotId: createdSlots[36]._id,
      queueNumber: 1,
      visitReason: 'General outpatient check-in (demo)',
      status: BookingStatus.CANCELLED,
      scheduledAt: createdSlots[36].scheduledAt,
      checkedInAt: null,
      completedAt: null,
      waitTimeMinutes: null,
    },
  ];

  await BookingModel.insertMany(sampleBookings);

  // Sync bookedCount for active/completed bookings
  const activeSlotIds = [createdSlots[0]._id, createdSlots[1]._id, createdSlots[4]._id, createdSlots[12]._id, createdSlots[24]._id];
  await SlotModel.updateMany({ _id: { $in: activeSlotIds } }, { $set: { bookedCount: 1 } });

  console.log('Seed complete! Invented demo accounts (password: DemoPass123!):');
  console.log(`  - Clinic Staff: ${staffUser.email}`);
  console.log(`  - Patient 1:    ${patientAmina.email}`);
  console.log(`  - Patient 2:    ${patientDavid.email}`);
  console.log(`  - Clinics: ${clinics.length}, Slots: ${createdSlots.length}, Bookings: ${sampleBookings.length}`);

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
