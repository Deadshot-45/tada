# Tada — Event Ticketing Full-Stack TDD Kata

Full-stack event ticketing application built with strict Red-Green-Refactor TDD, transactional PostgreSQL concurrency control, and transparent AI collaboration.

## Architecture

- **Backend (`/backend`):** Node.js, TypeScript, Express, PostgreSQL (Neon), Prisma, Zod, Vitest + Supertest
- **Frontend (`/frontend`):** React (Vite), TypeScript, Tailwind CSS, TanStack Query, React Hook Form + Zod
- **AI Logs (`/prompts`):** Place verbatim, unedited AI session transcripts here before final submission

## Prerequisites

- Node.js 22+
- PostgreSQL 15+ (local or Neon) with separate development (`DATABASE_URL`) and test (`DATABASE_URL_TEST`) databases

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL, DATABASE_URL_TEST, and JWT_SECRET
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Implemented API Endpoints

- `POST /api/auth/register` — Register user (`USER` role) and issue JWT
- `POST /api/auth/login` — Authenticate user and issue JWT
- `GET /api/auth/me` — Get current authenticated user
- `GET /api/events` — List upcoming/all events
- `GET /api/events/search` — Filter by `name`, `venue` (case-insensitive partial), `category` (exact), `startDate`/`endDate`, `minPrice`/`maxPrice`
- `GET /api/events/:id` — Get event details
- `POST /api/events` (`ADMIN`) — Create event (maps `P2002` duplicate `eventCode` to `409 Conflict`)
- `PUT /api/events/:id` (`ADMIN`) — Update event (`P2002` -> `409 Conflict`)
- `DELETE /api/events/:id` (`ADMIN`) — Delete event
- `POST /api/events/:id/add-seats` (`ADMIN`) — Atomically add seats
- `POST /api/events/:id/book` — Transactional booking with `SELECT ... FOR UPDATE`, past-event guard, and price snapshot
- `GET /api/bookings/me` — List authenticated user's bookings
- `POST /api/bookings/:id/cancel` — Transactional idempotent cancellation with ownership check (`403`) and seat restoration

## Running Tests

```bash
cd backend
npm test
```

Latest verified run: **3 test files, 19/19 tests passed** (`auth.test.ts`, `events.test.ts`, `bookings.test.ts` against PostgreSQL `DATABASE_URL_TEST`).

## My AI Usage

- **Assistant:** Gemini (Antigravity IDE)
- **How it was used:**
  - Analyzed [PLAN.md](PLAN.md) and scaffolded the TypeScript monorepo (`/backend`, `/frontend`, `/prompts`) and Prisma schema.
  - Practiced strict Red-Green-Refactor TDD: wrote failing Supertest specs first (`test:` commits), implemented minimal passing code (`feat:` commits), and extracted shared validation middleware (`refactor:` commit).
  - Structured PostgreSQL row-level locking (`SELECT ... FOR UPDATE` inside `prisma.$transaction`) for concurrent booking and cancellation safety.
  - Built the React + Tailwind + TanStack Query + React Hook Form frontend SPA.
- **Verification:** All 19 backend integration/concurrency tests, TypeScript typechecks, and production builds (`backend` and `frontend`) were executed and verified locally against Neon PostgreSQL.
