-- CreateTable
CREATE TABLE "Showtime" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "dateTime" TIMESTAMP(3) NOT NULL,
    "label" TEXT,
    "seatsAvailable" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Showtime_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Showtime_eventId_dateTime_idx" ON "Showtime"("eventId", "dateTime");

-- CreateIndex
CREATE UNIQUE INDEX "Showtime_eventId_dateTime_key" ON "Showtime"("eventId", "dateTime");

-- AddForeignKey
ALTER TABLE "Showtime" ADD CONSTRAINT "Showtime_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill a default Showtime row for any existing Event rows
INSERT INTO "Showtime" ("id", "eventId", "dateTime", "label", "seatsAvailable", "createdAt", "updatedAt")
SELECT
    'st_' || "id",
    "id",
    "dateTime",
    'Default',
    "seatsAvailable",
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "Event"
ON CONFLICT ("eventId", "dateTime") DO NOTHING;

-- AlterTable: add nullable showtimeId columns first for safe backfill
ALTER TABLE "Seat" ADD COLUMN "showtimeId" TEXT;
ALTER TABLE "Booking" ADD COLUMN "showtimeId" TEXT;
ALTER TABLE "BookedSeat" ADD COLUMN "showtimeId" TEXT;

-- Backfill showtimeId on existing Seat, Booking, and BookedSeat rows
UPDATE "Seat" s
SET "showtimeId" = st."id"
FROM "Showtime" st
WHERE st."eventId" = s."eventId" AND s."showtimeId" IS NULL;

UPDATE "Booking" b
SET "showtimeId" = st."id"
FROM "Showtime" st
WHERE st."eventId" = b."eventId" AND b."showtimeId" IS NULL;

UPDATE "BookedSeat" bs
SET "showtimeId" = st."id"
FROM "Showtime" st
WHERE st."eventId" = bs."eventId" AND bs."showtimeId" IS NULL;

-- Enforce NOT NULL after backfill
ALTER TABLE "Seat" ALTER COLUMN "showtimeId" SET NOT NULL;
ALTER TABLE "Booking" ALTER COLUMN "showtimeId" SET NOT NULL;
ALTER TABLE "BookedSeat" ALTER COLUMN "showtimeId" SET NOT NULL;

-- Drop old event-scoped unique indexes
DROP INDEX IF EXISTS "Seat_eventId_rowLabel_seatNumber_key";
DROP INDEX IF EXISTS "BookedSeat_eventId_seatId_key";

-- Create new slot-scoped indexes and unique constraints
CREATE INDEX "Seat_showtimeId_status_idx" ON "Seat"("showtimeId", "status");
CREATE UNIQUE INDEX "Seat_showtimeId_rowLabel_seatNumber_key" ON "Seat"("showtimeId", "rowLabel", "seatNumber");

CREATE INDEX "Booking_showtimeId_idx" ON "Booking"("showtimeId");
CREATE UNIQUE INDEX "BookedSeat_showtimeId_seatId_key" ON "BookedSeat"("showtimeId", "seatId");

-- AddForeignKey
ALTER TABLE "Seat" ADD CONSTRAINT "Seat_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookedSeat" ADD CONSTRAINT "BookedSeat_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;
