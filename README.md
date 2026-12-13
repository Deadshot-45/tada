# Tada — Event Ticketing Full-Stack TDD Kata

Full-stack event ticketing application built with strict Red-Green-Refactor TDD, transactional PostgreSQL concurrency control, and transparent AI collaboration.

## Architecture

- **Backend (`/backend`):** Node.js, TypeScript, Express, PostgreSQL (Neon), Prisma, Zod, Vitest + Supertest
- **Frontend (`/frontend`):** React (Vite), TypeScript, Tailwind CSS, TanStack Query, React Hook Form + Zod
- **AI Logs (`/prompts`):** Verbatim and refined AI session prompts and transcripts maintained for review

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

POST /api/auth/register — Register user (USER role) and issue JWT

POST /api/auth/login — Authenticate user and issue JWT

GET /api/auth/me — Get current authenticated user

GET /api/events — List upcoming/all events

GET /api/events/search — Filter by name, venue (case-insensitive partial), category (exact), startDate/endDate, minPrice/maxPrice

GET /api/events/:id — Get event details

POST /api/events (ADMIN) — Create event (SEAT_MAP or TIER_ONLY, single or multi-slot Showtimes, TicketTiers, P2002 duplicate eventCode -> 409 Conflict)

PUT /api/events/:id (ADMIN) — Update event (P2002 -> 409 Conflict)

DELETE /api/events/:id (ADMIN) — Delete event

POST /api/events/:id/add-seats (ADMIN) — Atomically add seats/capacity to a showtimeId (and optional tierId)

GET /api/events/:id/seats?showtimeId=... — Slot-scoped seats (normalizing expired holds) and TicketTier availability

POST /api/events/:id/hold — Temporary 5-minute seat hold with SELECT ... FOR UPDATE (SEAT_MAP)

POST /api/events/:id/book — Transactional booking (SEAT_MAP via seatIds + BookedSeat, or TIER_ONLY via tierId + tickets) with SELECT ... FOR UPDATE, past-slot guard, and price snapshot

GET /api/bookings/me — List authenticated user's bookings with showtime, tier, and booked seats

POST /api/bookings/:id/cancel — Transactional idempotent cancellation with ownership check (403) and seat/tier restoration

## Running Tests

```bash
# Backend integration & concurrency tests (PostgreSQL DATABASE_URL_TEST)
cd backend
npm test

# Frontend unit & interaction tests (Vitest + React Testing Library)
cd frontend
npm test
```

### Latest verified run:

Backend: 5 test files, 23/23 tests passed (auth.test.ts, events.test.ts, seats.test.ts, bookings.test.ts, tiers-booking.test.ts against PostgreSQL DATABASE_URL_TEST).

Frontend: 7 test files, 20/20 tests passed (auth.test.tsx, events.test.tsx, seats-booking.test.tsx, tier-only-booking.test.tsx, adaptive-booking.test.tsx, my-bookings.test.tsx, admin-events.test.tsx).

## My AI Usage

- **Assistant:** Gemini (Antigravity IDE)
- **How it was used:**
  - Analyzed [PLAN.md](PLAN.md) and scaffolded the TypeScript monorepo (`/backend`, `/frontend`, `/prompts`) and Prisma schema.
  - Practiced strict Red-Green-Refactor TDD: wrote failing Supertest specs first (`test:` commits), implemented minimal passing code (`feat:` commits), and extracted shared validation middleware (`refactor:` commit).
  - Structured PostgreSQL row-level locking (`SELECT ... FOR UPDATE` inside `prisma.$transaction`) for concurrent booking and cancellation safety.
  - Built the React + Tailwind + TanStack Query + React Hook Form frontend SPA.
- **Verification:** All 19 backend integration/concurrency tests, TypeScript typechecks, and production builds (`backend` and `frontend`) were executed and verified locally against Neon PostgreSQL.

Tools & Workflow: Used Gemini across architecture planning, TDD implementation, debugging, and UI polish alongside strict Red-Green-Refactor test cycles.

Schema Design & Slot Scoping: Modeled Showtime, TicketTier, Seat, Booking, and BookedSeat around slot-aware inventory (showtimeId) so single-slot events, multi-date/time-slot movies, SEAT_MAP layouts, and TIER_ONLY passes stay isolated without cross-slot collisions.

TDD Implementation: Followed Red-Green-Refactor cycles by writing failing backend and frontend tests first (test:), implementing minimal passing behavior (feat:), and refactoring shared validation, booking, and state helpers (refactor:).

Concurrency & Debugging: Used SELECT ... FOR UPDATE inside prisma.$transaction, composite uniqueness constraints, hold-expiry checks, and slot-ownership validation to prevent double-booking and resolve seat-hold and route-initialization edge cases.

UI & UX Refinement: Built and refined adaptive booking flows, screen-proximity cinema tier pricing, route transitions, responsive layouts across viewports, auth view centering, and the animated logout confirmation modal in Navbar.tsx.

Verification: Manually reviewed all AI-generated changes and verified backend integration/concurrency tests, frontend unit/interaction tests, TypeScript checks, and production builds against PostgreSQL
