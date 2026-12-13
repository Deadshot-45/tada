Build out the FULL-FLEDGED Event Ticket Booking System inside our existing repository (Node.js/TypeScript + Express + PostgreSQL + Prisma on the backend; HTML5, CSS3, Tailwind CSS, and React with TypeScript on the frontend), following strict Test-Driven Development (TDD: Red -> Green -> Refactor) throughout.

### 1. Inspect Existing Repo & Finalize Prisma Schema
First inspect the existing backend, Prisma setup, and frontend files without recreating base scaffolding. Then update `prisma/schema.prisma` to support:
- `SeatingMode` enum: `SEAT_MAP`, `TIER_ONLY`.
- Keep `Role` (`USER`, `ADMIN`), `BookingStatus` (`CONFIRMED`, `CANCELLED`), and `SeatStatus` (`AVAILABLE`, `HELD`, `BOOKED`).
- `Event`: keep `id`, `eventCode` (`@unique`), `name`, `description`, `venue`, `category`, `images` (`Image[]`), `dateTime`, `ticketPrice`, `totalSeats`, `seatsAvailable`, `seatTiers` (`Json?`), `showtimes` (`Json?`), plus add `seatingMode` (`SeatingMode`, default `SEAT_MAP`), optional `startDate` (`DateTime?`), and optional `endDate` (`DateTime?`).
- `Showtime`: `id`, `eventId`, `dateTime`, `label` (`String?`), `seatsAvailable` (`Int`), relation to `Event` (`onDelete: Cascade`), `seats` (`Seat[]`), `bookings` (`Booking[]`), `bookedSeats` (`BookedSeat[]`), with `@@unique([eventId, dateTime])` and `@@index([eventId, dateTime])`.
- `TicketTier`: `id`, `eventId`, `showtimeId` (`String?`), `name` (e.g., `"Front"`, `"Middle"`, `"Back"`), `price` (`Decimal @db.Decimal(10, 2)`), `capacity` (`Int`), `seatsAvailable` (`Int`), `sortOrder` (`Int` default `0`), relations to `Event` and optional `Showtime`, with `@@index([eventId])` and `@@index([showtimeId])`.
- `Seat`: `id`, `eventId`, `showtimeId`, `tierId` (`String?`), `rowLabel`, `seatNumber`, `price` (`Decimal? @db.Decimal(10, 2)`), `status` (`SeatStatus @default(AVAILABLE)`), `heldByUserId` (`String?`), `holdExpiresAt` (`DateTime?`), relations to `Event`, `Showtime`, optional `TicketTier`, optional `User` (`heldByUser`), and `BookedSeat[]`, with `@@unique([showtimeId, rowLabel, seatNumber])` and `@@index([showtimeId, status])`.
- `Booking`: `id`, `userId`, `eventId`, `showtimeId`, `tierId` (`String?`), `tickets` (`Int @default(0)`), `totalPrice` (`Decimal @db.Decimal(10, 2)`), `status` (`BookingStatus @default(CONFIRMED)`), `bookedAt` (`DateTime @default(now())`), `cancelledAt` (`DateTime?`), relations to `User`, `Event`, `Showtime`, optional `TicketTier`, and `BookedSeat[]`, with `@@index([userId])`, `@@index([eventId])`, and `@@index([showtimeId])`.
- `BookedSeat`: `id`, `bookingId`, `eventId`, `showtimeId`, `seatId`, relations to `Booking`, `Event`, `Showtime`, and `Seat`, with `@@unique([showtimeId, seatId])` and `@@index([bookingId])`.

Generate the Prisma migration, create a realistic seed script (`prisma/seed.ts`) with sample users (`USER` and `ADMIN`), single-slot events, multi-day/time-slot movie events (`SEAT_MAP` with tiers + rows/seats), and concert/tier-only events (`TIER_ONLY` with Front/Middle/Back tiers), and configure `DATABASE_URL_TEST` for integration tests against PostgreSQL.

### 2. Backend REST API & Business Rules (Strict TDD: Red -> Green -> Refactor)
Write failing tests BEFORE implementing each feature slice, then implement and refactor cleanly:

1. **Auth (`POST /api/auth/register`, `POST /api/auth/login`):**
   - Validate inputs (`name`, `email`, `password`), hash passwords with `bcryptjs`, reject duplicate emails (`409` or `400`), return signed JWT with `userId`, `email`, `name`, and `role`.
   - Auth middleware (`authenticate`) and role guard (`requireAdmin`).

2. **Events & Search (`POST /api/events`, `GET /api/events`, `GET /api/events/search`, `GET /api/events/:id`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`):**
   - Register `GET /api/events/search` BEFORE `GET /api/events/:id`.
   - Support filtering on `GET /api/events/search` by `name` (case-insensitive substring), `venue` (case-insensitive substring), `category`, `startDate` / `endDate`, and `minPrice` / `maxPrice`.
   - `POST /api/events` (Admin only): enforce unique `eventCode` (reject duplicates with `409` or `400`). Support `seatingMode: "SEAT_MAP" | "TIER_ONLY"`, single `dateTime` OR multiple `showtimes` (date + time slots), and `TicketTier` entries (defaulting to Front/Middle/Back if `TIER_ONLY` and none supplied). When `seatingMode === "SEAT_MAP"`, generate `Seat` records per showtime with row/seat labels and tier assignment.
   - `PUT /api/events/:id` (Admin only): update event details and enforce unique `eventCode`.
   - `DELETE /api/events/:id` (Admin only): delete event cleanly.
   - `POST /api/events/:id/add-seats` (Admin only): add seats/capacity atomically inside a transaction (for a specified `showtimeId` and optional `tierId` / new row seats).

3. **Slot-Scoped Seats, Temporary Holds, Booking & Cancellation:**
   - `GET /api/events/:id/seats?showtimeId=...` (or `/api/showtimes/:showtimeId/seats`): validate `showtimeId` belongs to `eventId`, treat expired holds (`status === "HELD"` and `holdExpiresAt <= now`) as available, return showtime `dateTime`, tier availability (`TicketTier`), and—for `SEAT_MAP`—ONLY seats belonging to that `showtimeId`.
   - `POST /api/events/:id/hold` (Authenticated, for `SEAT_MAP`): accept `{ showtimeId, seatIds }` (`seatIds.length >= 1`). Inside `prisma.$transaction`:
     - Verify `showtime.dateTime > now` (`400` if past/started).
     - Lock target `Seat` rows in deterministic sorted order (`ORDER BY id` / `SELECT ... FOR UPDATE`) to prevent deadlocks.
     - Verify every seat belongs to `eventId` and `showtimeId`, and is not `BOOKED` and not validly `HELD` by another user (`holdExpiresAt > now`).
     - Set `status = "HELD"`, `heldByUserId = req.user.id`, `holdExpiresAt = now + TTL` (e.g., 5 minutes), and return `holdExpiresAt`.
   - `POST /api/events/:id/book` (Authenticated):
     - Inside `prisma.$transaction`, verify `showtime.dateTime > now` (`400` if past/started).
     - **If `SEAT_MAP`:** accept `{ showtimeId, seatIds }` (`seatIds.length >= 1`). Lock target `Seat` rows in sorted order (`FOR UPDATE`), verify all belong to `eventId` & `showtimeId` and are not `BOOKED` and are either `AVAILABLE`, expired-hold (`holdExpiresAt <= now`), or actively `HELD` by `req.user.id` (`holdExpiresAt > now`). Mark seats `BOOKED`, clear `heldByUserId` and `holdExpiresAt`, compute `totalPrice` from each seat's price/tier price at booking time, create `Booking` (`CONFIRMED`, `tickets = seatIds.length`, `totalPrice`) and `BookedSeat` rows (`@@unique([showtimeId, seatId])`), and decrement tier/showtime/event available counts.
     - **If `TIER_ONLY`:** accept `{ showtimeId, tierId, tickets }` where `tickets` is a positive integer `>= 1` (`400` otherwise). Atomically check and decrement `TicketTier.seatsAvailable >= tickets`, `Showtime.seatsAvailable >= tickets`, and `Event.seatsAvailable >= tickets` inside the transaction; if insufficient seats, throw a `400` error and roll back with zero seat changes. Snapshot `totalPrice = tier.price * tickets` and create `Booking` (`CONFIRMED`, `tierId`, `tickets`, `totalPrice`).
   - `GET /api/bookings/me` (Authenticated): return the logged-in user's bookings with event, showtime `dateTime`, tier, booked seats, `tickets`, `totalPrice`, `status`, `bookedAt`, and `cancelledAt`.
   - `POST /api/bookings/:id/cancel` (Authenticated): inside `prisma.$transaction`:
     - Fetch booking; return `404` if not found, `403` if `booking.userId !== req.user.id`, `400` if `booking.status === "CANCELLED"` (cannot cancel twice), and `400` if `booking.showtime.dateTime <= now` (cannot cancel after event/slot starts).
     - Set `status = "CANCELLED"` and `cancelledAt = now`.
     - If `SEAT_MAP` (or `bookedSeats.length > 0`): release seats back to `AVAILABLE` (clearing hold fields) and delete `BookedSeat` records so seats are free again.
     - Restore `TicketTier.seatsAvailable` (if `tierId` set), `Showtime.seatsAvailable`, and `Event.seatsAvailable` by `booking.tickets`.

4. **Backend Integration & Concurrency Tests:**
   - Test concurrent `POST /api/events/:id/book` requests racing on the same `showtimeId` + `seatIds` (`SEAT_MAP`) and racing for remaining tickets on a `TIER_ONLY` tier: verify no overbooking, no duplicate `BookedSeat`, and clean error responses on losers.
   - Test switching between different date + time slots (`showtimeId`) so each slot returns only its own seats and allows independent booking of the same seat label across slots.
   - Test temporary hold blocking another user while active, expiring after `holdExpiresAt`, and allowing the holding user to complete booking.
   - Test past event/slot rejection, invalid ticket counts (`0`, `-1`, `1.5`), duplicate `eventCode`, unauthorized cancel (`403`), and double cancel (`400`).

### 3. Full-Fledged Frontend SPA (HTML5, CSS3, Tailwind CSS, React + TypeScript, TDD)
Write failing frontend tests FIRST (Red), implement the UI cleanly (Green), and refactor:
- **Authentication & Session:** Login & Register forms/modal, JWT handling, logout, user badge, and Admin navigation/controls.
- **Home / Events Dashboard & Search/Filters:** Show upcoming events (with badges for single-slot vs multi-date showtimes and `SEAT_MAP` vs `TIER_ONLY`), live search by name/venue, and filters by category (`concert`, `conference`, `sports`, `theatre`, etc.), date range, and price range.
- **Event Booking Experience (Date + Time Slot Aware):**
  - Display available dates & time slots (`showtime.dateTime`); auto-select when there's one slot, or let users pick a date and specific time slot when multiple slots exist.
  - Show the active date & time slot clearly on the booking panel/seat map, key seat/tier fetches by `showtimeId`, and clear selected seats when changing date or time slot.
  - For `SEAT_MAP`: render only that slot's seats grouped/colored by tier (e.g., Front, Middle, Back) with `AVAILABLE`, `HELD` (showing hold timer when held by current user, locked when held by another user), and `BOOKED` states; support holding seats (`POST /api/events/:id/hold`) and confirming booking (`POST /api/events/:id/book`).
  - For `TIER_ONLY`: render tiers (e.g., Front, Middle, Back) with price and remaining seats, plus ticket quantity selector (`>= 1`) and booking confirmation.
  - Disable booking/selection controls when the selected slot has started/passed or has `0` seats available.
- **My Bookings Page:** List the user's bookings with event name, active date & time slot, tier/seats, tickets count, total price paid, booking time, status badge (`CONFIRMED` / `CANCELLED`), and a working **Cancel** button on eligible upcoming confirmed bookings.
- **Admin Dashboard / Forms:** Create events (single slot or multiple date/time slots, `SEAT_MAP` or `TIER_ONLY` with tiers), edit events, delete events, and add seats (`POST /api/events/:id/add-seats`).

### 4. Process, Git & Deliverable Discipline
- Maintain clear Red -> Green -> Refactor commits with AI co-author trailers (`Co-authored-by: ...`) on commits where AI assisted.
- Keep `README.md` updated with setup steps, test report summary, screenshots, and the **My AI Usage** section, and save unedited chat logs in `prompts/`.
