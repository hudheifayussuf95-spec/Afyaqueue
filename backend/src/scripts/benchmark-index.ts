import 'dotenv/config';
import mongoose, { Types } from 'mongoose';
import { BookingStatus } from '../common/enums/booking-status.enum';

/**
 * A2 — Query Performance Proof:
 * Seeds 12,000 invented booking records and compares MongoDB explain('executionStats')
 * BEFORE (COLLSCAN) vs AFTER (IXSCAN) adding the compound index
 * `{ clinicId: 1, status: 1, scheduledAt: -1 }`.
 *
 * Run with:
 *   npm run benchmark:index            (uses MONGODB_URI, or falls back to mongodb-memory-server if --memory is passed)
 *   npm run benchmark:index -- --memory
 */
async function runBenchmark() {
  const useMemory = process.argv.includes('--memory');
  let mongoServer: any = null;
  let uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/afyaqueue_benchmark';

  if (useMemory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongoServer = await MongoMemoryServer.create();
    uri = mongoServer.getUri('afyaqueue_benchmark');
  }

  await mongoose.connect(uri);
  const db = mongoose.connection.db!;
  const collection = db.collection('bookings_benchmark');

  await collection.drop().catch(() => undefined);

  const TOTAL_RECORDS = 12000;
  const clinicIds = Array.from({ length: 6 }, () => new Types.ObjectId());
  const patientIds = Array.from({ length: 500 }, () => new Types.ObjectId());
  const statuses = [
    BookingStatus.BOOKED,
    BookingStatus.CHECKED_IN,
    BookingStatus.COMPLETED,
    BookingStatus.CANCELLED,
    BookingStatus.NO_SHOW,
  ];

  console.log(`Seeding ${TOTAL_RECORDS.toLocaleString()} invented booking documents...`);
  const docs: any[] = [];
  const baseTime = new Date('2026-01-01T08:00:00.000Z').getTime();

  for (let i = 0; i < TOTAL_RECORDS; i++) {
    const status = statuses[i % statuses.length];
    docs.push({
      patientId: patientIds[i % patientIds.length],
      clinicId: clinicIds[i % clinicIds.length],
      slotId: new Types.ObjectId(),
      queueNumber: (i % 10) + 1,
      visitReason: `Invented benchmark visit #${i + 1}`,
      status,
      scheduledAt: new Date(baseTime + i * 60000),
      waitTimeMinutes: status === BookingStatus.COMPLETED ? (i % 25) + 5 : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  await collection.insertMany(docs, { ordered: false });

  const targetClinicId = clinicIds[0];
  const queryFilter = { clinicId: targetClinicId, status: BookingStatus.BOOKED };
  const querySort = { scheduledAt: -1 as const };

  // 1. BEFORE INDEX (COLLSCAN)
  const beforeExplain: any = await collection
    .find(queryFilter)
    .sort(querySort)
    .limit(20)
    .explain('executionStats');

  const extractStats = (exp: any) => {
    const stats = exp.executionStats;
    const findStage = (plan: any): string => {
      if (!plan) return 'UNKNOWN';
      if (plan.stage === 'IXSCAN' || plan.stage === 'COLLSCAN') return plan.stage;
      return findStage(plan.inputStage || plan.inputStages?.[0]);
    };
    return {
      winningStage: findStage(exp.queryPlanner?.winningPlan),
      nReturned: stats.nReturned,
      totalDocsExamined: stats.totalDocsExamined,
      totalKeysExamined: stats.totalKeysExamined,
      executionTimeMillis: stats.executionTimeMillis,
    };
  };

  const before = extractStats(beforeExplain);

  // 2. CREATE COMPOUND INDEX (ESR: Equality clinicId, status -> Sort scheduledAt desc)
  await collection.createIndex(
    { clinicId: 1, status: 1, scheduledAt: -1 },
    { name: 'idx_clinic_status_scheduledAt' },
  );

  // 3. AFTER INDEX (IXSCAN)
  const afterExplain: any = await collection
    .find(queryFilter)
    .sort(querySort)
    .limit(20)
    .explain('executionStats');

  const after = extractStats(afterExplain);

  console.log('\n=== A2 MongoDB Query Performance Benchmark (12,000 bookings) ===');
  console.log('Query: find({ clinicId, status: "BOOKED" }).sort({ scheduledAt: -1 }).limit(20)');
  console.log('\nBEFORE compound index:');
  console.table([before]);
  console.log('\nAFTER compound index { clinicId: 1, status: 1, scheduledAt: -1 }:');
  console.table([after]);

  const docsReduction = ((1 - after.totalDocsExamined / Math.max(1, before.totalDocsExamined)) * 100).toFixed(2);
  console.log(`Documents examined reduced by: ${docsReduction}% (${before.totalDocsExamined} -> ${after.totalDocsExamined})`);

  await collection.drop().catch(() => undefined);
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

runBenchmark().catch((err) => {
  console.error('Benchmark failed:', err);
  process.exit(1);
});
