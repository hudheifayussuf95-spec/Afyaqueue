import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import * as request from 'supertest';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';

describe('AfyaQueue End-to-End API Workflow, RBAC, Concurrency (A1) & Token Rotation (A3)', () => {
  let app: INestApplication;
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    mongoServer = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongoServer.getUri('afyaqueue_e2e');
    process.env.JWT_ACCESS_SECRET = 'test-access-secret-1234567890';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-1234567890';

    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    if (mongoServer) await mongoServer.stop();
  });

  it('GET /api/health verifies database connectivity and returns X-Request-Id (A9)', async () => {
    const res = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('rejects malformed input with unified error format (C4)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        fullName: 'A',
        email: 'not-an-email',
        password: '123',
        unexpectedField: 'should-fail',
      })
      .expect(400);

    expect(res.body).toEqual(
      expect.objectContaining({
        statusCode: 400,
        error: expect.any(String),
        message: expect.any(Array),
        requestId: expect.any(String),
        timestamp: expect.any(String),
        path: '/api/auth/register',
      }),
    );
  });

  it('runs full booking workflow, enforces RBAC & ownership (C6), handles 5 simultaneous last-slot requests (A1), computes impact (A4), and detects refresh token reuse (A3)', async () => {
    const server = app.getHttpServer();

    // 1. Register clinic_staff and 5 patients (invented demo accounts)
    const staffReg = await request(server)
      .post('/api/auth/register')
      .send({
        fullName: 'Staff Demo',
        email: 'staff.e2e@afyaqueue.test',
        password: 'DemoPassword123!',
        role: 'clinic_staff',
      })
      .expect(201);

    const staffToken = staffReg.body.accessToken;

    const patients = await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        request(server)
          .post('/api/auth/register')
          .send({
            fullName: `Patient ${n} Demo`,
            email: `patient${n}.e2e@afyaqueue.test`,
            password: 'DemoPassword123!',
            role: 'patient',
          })
          .expect(201),
      ),
    );

    // 2. RBAC (C6): Patient cannot create a clinic -> 403 Forbidden
    await request(server)
      .post('/api/clinics')
      .set('Authorization', `Bearer ${patients[0].body.accessToken}`)
      .send({
        name: 'Unauthorized Clinic',
        city: 'Nairobi',
        address: 'Demo Street 1',
        services: ['General Outpatient'],
      })
      .expect(403);

    // 3. Clinic staff creates 2 clinics so we can verify server-side filtering & pagination (C8)
    const clinic1 = await request(server)
      .post('/api/clinics')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Kibera E2E Clinic',
        city: 'Nairobi',
        address: 'Demo Road 10',
        services: ['General Outpatient', 'Immunization'],
      })
      .expect(201);

    await request(server)
      .post('/api/clinics')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        name: 'Kondele E2E Clinic',
        city: 'Kisumu',
        address: 'Demo Market 20',
        services: ['General Outpatient'],
      })
      .expect(201);

    const filteredClinics = await request(server)
      .get('/api/clinics?city=Nairobi&page=1&limit=1')
      .expect(200);
    expect(filteredClinics.body.items).toHaveLength(1);
    expect(filteredClinics.body.items[0].name).toBe('Kibera E2E Clinic');
    expect(filteredClinics.body.meta.total).toBe(1);

    // 4. Staff creates a 1-capacity slot (last remaining slot scenario for A1)
    const singleSlot = await request(server)
      .post('/api/slots')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        clinicId: clinic1.body._id,
        date: '2027-01-15',
        startTime: '09:00',
        endTime: '09:30',
        serviceType: 'General Outpatient',
        capacity: 1,
      })
      .expect(201);

    // 5. CONCURRENCY TEST (A1): 5 patients simultaneously request the exact same last slot!
    const concurrentResponses = await Promise.all(
      patients.map((p, idx) =>
        request(server)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${p.body.accessToken}`)
          .send({
            slotId: singleSlot.body._id,
            visitReason: `Concurrent check-in test #${idx + 1}`,
          }),
      ),
    );

    const createdResponses = concurrentResponses.filter((r) => r.status === 201);
    const conflictResponses = concurrentResponses.filter((r) => r.status === 409);

    expect(createdResponses).toHaveLength(1);
    expect(conflictResponses).toHaveLength(4);

    const winnerBooking = createdResponses[0].body;
    const winnerIndex = concurrentResponses.findIndex((r) => r.status === 201);
    const otherIndex = winnerIndex === 0 ? 1 : 0;

    // Verify slot is now FULL with bookedCount === 1
    const slotAfter = await request(server).get(`/api/slots/${singleSlot.body._id}`).expect(200);
    expect(slotAfter.body.bookedCount).toBe(1);
    expect(slotAfter.body.status).toBe('FULL');

    // 6. OWNERSHIP TEST (C6 / Q15): Another patient cannot read or cancel the winner's booking
    await request(server)
      .get(`/api/bookings/${winnerBooking._id}`)
      .set('Authorization', `Bearer ${patients[otherIndex].body.accessToken}`)
      .expect(403);

    await request(server)
      .delete(`/api/bookings/${winnerBooking._id}`)
      .set('Authorization', `Bearer ${patients[otherIndex].body.accessToken}`)
      .expect(403);

    // 7. Staff checks winner in and completes appointment -> Impact aggregation updates (A4)
    await request(server)
      .patch(`/api/bookings/${winnerBooking._id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'CHECKED_IN', waitTimeMinutes: 9 })
      .expect(200);

    await request(server)
      .patch(`/api/bookings/${winnerBooking._id}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'COMPLETED' })
      .expect(200);

    // Unauthenticated callers cannot view internal impact telemetry
    await request(server).get('/api/impact/summary').expect(401);

    const impactRes = await request(server)
      .get('/api/impact/summary')
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);
    expect(impactRes.body.totals.totalBookings).toBeGreaterThanOrEqual(1);
    expect(impactRes.body.totals.completedBookings).toBeGreaterThanOrEqual(1);
    expect(impactRes.body.totals.avgWaitTimeMinutes).toBe(9);

    // 8. REFRESH TOKEN ROTATION & REUSE DETECTION (A3 / Q21)
    const initialRefresh = staffReg.body.refreshToken;
    const rotated = await request(server)
      .post('/api/auth/refresh')
      .send({ refreshToken: initialRefresh })
      .expect(200);
    expect(rotated.body.refreshToken).not.toBe(initialRefresh);

    // Replay the old/already-rotated token -> 401 AND revokes the new token in the same family
    await request(server)
      .post('/api/auth/refresh')
      .send({ refreshToken: initialRefresh })
      .expect(401);

    // Now even the previously valid rotated token must be rejected!
    await request(server)
      .post('/api/auth/refresh')
      .send({ refreshToken: rotated.body.refreshToken })
      .expect(401);
  });
});
