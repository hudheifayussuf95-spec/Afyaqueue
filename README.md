# AfyaQueue — Community Clinic Queue & Appointment Slot Booking (SDG 3.8)

> **SDG Target:** **SDG 3 (Good Health and Well-being) — Target 3.8: Access to essential health services**

## Problem Statement (C1)

> Patients at small community clinics struggle to plan their day and access timely care because walk-in queues are unmanaged and they cannot see open appointment slots in advance. My MVP lets them browse available clinic slots, book a guaranteed time slot, and follow their queue status while clinic staff manage slot capacity and check patients in. I will know it helps when average wait time from scheduled slot to check-in decreases and booked appointment completion rates improve.

> **Disclaimer (Invented Data Only):** AfyaQueue is a scheduling and queue-management MVP built strictly with invented demo data. It does not diagnose medical conditions, recommend treatment, or store real personal health records.

---

## Core Workflow

1. **Patient** signs up or logs in (`patient` role), filters clinics by city/search (server-side pagination), chooses an open slot, and books atomically.
2. **Backend (NestJS + MongoDB)** validates the DTO, checks JWT + role, and reserves capacity atomically via conditional `findOneAndUpdate` (`$expr: { $lt: ['$bookedCount', '$capacity'] }`) so two patients can never double-book the last slot.
3. **Patient** tracks their **Queue #** and booking status (`BOOKED` → `CHECKED_IN` → `COMPLETED`), edits their scheduling note, or cancels (atomically releasing slot capacity).
4. **Clinic Staff** (`clinic_staff` role) publishes slots and checks patients in/completes visits, recording observed wait times.
5. **Impact Dashboard** runs a MongoDB Aggregation Pipeline (`$facet`, `$group`, `$lookup`) to report overall completion rate, average wait time, and per-clinic performance.

---

## Architecture & Tech Stack

- **Backend:** NestJS 11, TypeScript, Mongoose 8, Passport JWT, `bcryptjs`, `class-validator`, `@nestjs/swagger`, `@nestjs/throttler`, `helmet`
- **Database:** MongoDB (5 collections: `users`, `clinics`, `slots`, `bookings`, `refresh_tokens`)
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, React Router v7 (mobile-first down to `360px`)
- **Testing & CI:** Jest (unit + E2E with `mongodb-memory-server`), Supertest, ESLint, GitHub Actions CI, Docker Compose

### Data Modelling Decisions (C2)

| Collection | Embedded vs Referenced | Reason |
| :--- | :--- | :--- |
| `clinics` | **Embeds** `openingHours[]` and `services[]` | Bounded (≤7 days), owned exclusively by one clinic, always read together with the clinic card. |
| `slots` | **References** `clinicId` | Unbounded growth across months/years; individual slot documents need atomic `bookedCount` updates (`A1`). |
| `bookings` | **References** `patientId`, `clinicId`, `slotId` (denormalizes `scheduledAt`) | High-volume transactional collection (10,000+ records); denormalized `scheduledAt` supports the compound ESR index `{ clinicId: 1, status: 1, scheduledAt: -1 }` (`A2`). |
| `users` | Optional `clinicId` ref for staff | Normalized authentication and role records (`patient`, `clinic_staff`). |
| `refresh_tokens` | References `userId`, stores SHA-256 `tokenHash` + `familyId` | Supports token rotation, logout revocation, and stolen-token reuse detection (`A3`). |

---

## Requirements Matrix

### Core (`C1`–`C10`)
- **C1 Problem:** Problem sentence, SDG 3.8 target, and single workflow documented above.
- **C2 Data model:** 5 validated Mongoose schemas (`backend/src/*/schemas/*.schema.ts`).
- **C3 API:** Full CRUD across `clinics`, `slots`, and `bookings` with REST status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`).
- **C4 Validation & errors:** Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) + `AllExceptionsFilter` unified error response.
- **C5 Authentication:** `bcryptjs` password hashing + JWT access tokens + `JwtAuthGuard`.
- **C6 Authorisation:** `patient` & `clinic_staff` roles via `@Roles()` + `RolesGuard`, plus strict ownership checks in `BookingsService` (`403` on cross-patient access).
- **C7 React interface:** 5 responsive (`360px`+) screens (`LoginRegister`, `ClinicsSlots`, `MyBookings`, `StaffQueue`, `ImpactDashboard`) with loading, empty, and error states.
- **C8 Lists:** Server-side search, filtering, and pagination on `GET /api/clinics`, `GET /api/slots`, and `GET /api/bookings`.
- **C9 Tests:** 12 service unit tests + full E2E workflow test (`npm test`, `npm run test:e2e`).
- **C10 Delivery:** `.env.example`, `seed.ts`, Swagger UI (`/api/docs`), Docker Compose, and live deployment instructions.

### Advanced (`A1`, `A2`, `A3`, `A4`, `A8`, `A9`)
- **A1 Concurrency:** Atomic conditional slot update (`BookingsService.create`) verified by E2E test firing 5 simultaneous requests for a 1-capacity slot (1 × `201`, 4 × `409`).
- **A2 Query performance:** `npm run benchmark:index` seeds 12,000 bookings and compares `explain('executionStats')` before (`COLLSCAN`) vs after (`IXSCAN`) compound index `{ clinicId: 1, status: 1, scheduledAt: -1 }`.
- **A3 Session security:** Rotating SHA-256 refresh tokens with family-wide revocation on logout or stolen-token reuse (`AuthService.refresh`).
- **A4 Impact dashboard:** MongoDB Aggregation Pipeline (`ImpactService.getSummary`) visualized in `/impact`.
- **A8 Automated pipeline:** `.github/workflows/ci.yml` runs lint, unit tests, E2E tests, and builds on every push/PR; `docker compose up --build` runs the entire stack locally.
- **A9 Running in production:** Structured JSON logs with `X-Request-Id` (`RequestIdMiddleware`), active DB ping at `GET /api/health`, and rate-limited `POST /api/auth/login` (`@nestjs/throttler`).

---

## Run Locally in Under 15 Minutes (C10)

### Option 1: One-Command Docker Compose (Recommended)
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api`
- Swagger Docs: `http://localhost:4000/api/docs`
- Health Check: `http://localhost:4000/api/health`

Seed demo data inside the running backend container:
```bash
docker compose exec backend npm run seed
```

### Option 2: Manual Local Setup (Node.js 20+ & MongoDB / Atlas)

1. **Configure environment variables**
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   Update `MONGODB_URI` in `backend/.env` with your local MongoDB or MongoDB Atlas connection string.

2. **Install & seed the backend**
   ```bash
   cd backend
   npm install
   npm run seed
   npm run start:dev
   ```

3. **Install & run the frontend**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Invented Demo Accounts (Created by `npm run seed`)
| Role | Email | Password |
| :--- | :--- | :--- |
| Clinic Staff | `staff.demo@afyaqueue.test` | `DemoPass123!` |
| Patient 1 | `amina.demo@afyaqueue.test` | `DemoPass123!` |
| Patient 2 | `david.demo@afyaqueue.test` | `DemoPass123!` |

---

## Running Tests & Index Benchmark

```bash
cd backend

# Lint
npm run lint

# Unit tests (12 service unit tests)
npm test

# End-to-End API test (workflow, RBAC 403, A1 5-way concurrency, A3 token reuse, A4 impact, A9 health)
npm run test:e2e

# A2 12,000-record MongoDB explain() before vs after compound index
npm run benchmark:index -- --memory
```

### Verified A2 Benchmark Output (`12,000` bookings)
Query: `bookings.find({ clinicId, status: "BOOKED" }).sort({ scheduledAt: -1 }).limit(20)`

| Stage | Winning Plan | Docs Examined | Keys Examined | Execution Time |
| :--- | :--- | ---: | ---: | ---: |
| **Before** (no compound index) | `COLLSCAN` | `12,000` | `0` | `18 ms` |
| **After** `{ clinicId: 1, status: 1, scheduledAt: -1 }` | `IXSCAN` | `20` | `20` | `3 ms` |

**Result:** **99.83% fewer documents examined** (`12,000 → 20`) and **6× faster execution** (`18 ms → 3 ms`).

---

## AI Tools Declaration

AI coding assistance (Antigravity / Gemini) was used to scaffold project boilerplate, refine TypeScript DTOs and Mongoose schemas, draft unit/E2E test structures, and review concurrency and indexing patterns. Every architectural decision, schema relationship, concurrency guard, and React state boundary was reviewed, tested, and verified locally so I can explain and modify every part of the codebase live.
