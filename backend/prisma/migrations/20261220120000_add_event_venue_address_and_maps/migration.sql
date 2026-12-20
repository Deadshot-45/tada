-- AlterTable: add venueAddress as nullable first for safe backfill on existing populated tables
ALTER TABLE "Event"
  ADD COLUMN IF NOT EXISTS "venueAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "googleMapsUrl" TEXT;

-- Backfill existing events using their venue name before enforcing NOT NULL
UPDATE "Event"
SET "venueAddress" = "venue"
WHERE "venueAddress" IS NULL OR BTRIM("venueAddress") = '';

-- Enforce non-null constraint on venueAddress
ALTER TABLE "Event"
  ALTER COLUMN "venueAddress" SET NOT NULL;

-- AlterTable: add optional session end timestamp to Showtime
ALTER TABLE "Showtime"
  ADD COLUMN IF NOT EXISTS "endsAt" TIMESTAMP(3);

-- CreateIndex: composite index for event date range queries
CREATE INDEX IF NOT EXISTS "Event_startDate_endDate_idx" ON "Event"("startDate", "endDate");
