/senior-architect 
You are working inside an ALREADY-CREATED repository for an Event Ticket Booking System (Node.js/TypeScript + Express + PostgreSQL + Prisma). Do NOT recreate project scaffolding from scratch; first inspect the existing codebase and database schema, adapt to existing conventions where sensible, and implement the backend logic using strict Test-Driven Development (TDD: Red -> Green -> Refactor).

### Step 1: Check Existing Schema & Project Setup First
Before writing application code or tests:
1. Inspect `prisma/schema.prisma` (and existing migrations, models, enums, seed files, routes, controllers, services, middlewares, and test setup).
2. Compare the existing schema against the required seat-by-seat + temporary hold + booking model:
   - `User`: `id`, `email` (`@unique`), `passwordHash`, `role` (`USER` | `ADMIN`), `createdAt`
   - `Event`: `id`, `eventCode` (`@unique`), `name`, `venue`, `category`, `dateTime`, `ticketPrice`, `seatsAvailable`, `createdAt`, `updatedAt`
   - `Seat`: `id`, `eventId`, `rowLabel`, `seatNumber`, `price` (optional override or derived from event `ticketPrice`), `status` (`AVAILABLE` | `HELD` | `BOOKED`), `heldByUserId` (nullable), `holdExpiresAt` (nullable), `@@unique([eventId, rowLabel, seatNumber])`
   - `Booking`: `id`, `userId`, `eventId`, `totalPrice`, `status` (`CONFIRMED` | `CANCELLED`), `bookedAt`, `cancelledAt`
   - `BookedSeat`: `id`, `bookingId`, `eventId`, `seatId`, `@@unique([eventId, seatId])` — prevents two confirmed bookings from claiming the same seat on the same event.
3. Report any schema mismatches or missing models/fields/constraints, update `prisma/schema.prisma` and generate a migration (and configure `DATABASE_URL_TEST` for integration tests against a real PostgreSQL database—do not use an in-memory DB).

### Step 2: Implement Logic via Strict TDD (Red -> Green -> Refactor)
For each feature slice below, write failing tests FIRST (Red), implement the minimal logic to pass (Green), then clean up/refactor while keeping tests green:

1. **Auth & Authorization (`POST /api/auth/register`, `POST /api/auth/login`, JWT & Role Guards):**
   - Hash passwords (`bcryptjs`), issue/verify JWTs, enforce `ADMIN` vs `USER` roles, reject duplicate emails cleanly.
2. **Events & Search (`POST /api/events`, `GET /api/events`, `GET /api/events/search`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`):**
   - Register `/api/events/search` BEFORE `/api/events/:id`.
   - Support filtering by `name`, `venue`, `category`, `startDate`/`endDate`, and `minPrice`/`maxPrice`.
   - Enforce unique `eventCode` on create and update; reject duplicates cleanly without partial/corrupt writes.
   - Support adding seats/capacity atomically (`POST /api/events/:id/add-seats`, Admin only).
3. **Seat Availability & Temporary Holds (`GET /api/events/:id/seats`, `POST /api/events/:id/hold`):**
   - Treat expired holds (`status === 'HELD'` and `holdExpiresAt <= now`) as available.
   - Inside a transaction, validate non-empty `seatIds` and `event.dateTime > now`, lock target seats in deterministic order (`FOR UPDATE` / transactional check), reject seats that are `BOOKED` or actively `HELD` by another user (`holdExpiresAt > now`), and set `HELD` + `heldByUserId` + `holdExpiresAt` (e.g., 5-minute TTL).
4. **Atomic Booking & Cancellation (`POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`):**
   - Run `book` and `cancel` inside `prisma.$transaction`:
     - **Book:** Reject non-empty/invalid `seatIds` or past events (`event.dateTime <= now`); lock requested seats in sorted order (`FOR UPDATE`); verify each seat is not `BOOKED` and is either `AVAILABLE`, expired-hold, or actively `HELD` by `req.user.id`; mark seats `BOOKED`, clear hold fields, snapshot `totalPrice` at booking time, create `Booking` (`CONFIRMED`) and `BookedSeat` rows (enforced by `@@unique([eventId, seatId])`), and update `Event.seatsAvailable`.
     - **Cancel:** Verify booking ownership (`403` if not owner), verify `event.dateTime > now` (`400` if started/past), reject already `CANCELLED` bookings (`400`—cannot cancel twice), mark booking `CANCELLED` with `cancelledAt`, release seats back to `AVAILABLE`, remove/release `BookedSeat`, and restore `Event.seatsAvailable`.

### Step 3: Required Edge & Concurrency Tests
Include integration tests against PostgreSQL covering:
- Concurrent `POST /api/events/:id/book` race condition on the same seat(s): only one succeeds, the other fails cleanly, and no duplicate `BookedSeat` row is created.
- Seat hold blocking another user while active, and releasing/allowing booking after `holdExpiresAt` expires or when held by the same user.
- Past event rejection on hold/book/cancel, invalid `seatIds` rejection, duplicate `eventCode` rejection, non-owner cancellation (`403`), and double-cancellation rejection (`400`).
