-- CreateEnum: payment lifecycle status distinct from booking status
DO $$ BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable: add paymentStatus, refundAmount, and refundedAt to Booking
ALTER TABLE "Booking"
  ADD COLUMN IF NOT EXISTS "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "refundAmount" DECIMAL(10, 2),
  ADD COLUMN IF NOT EXISTS "refundedAt" TIMESTAMP(3);

-- Backfill existing bookings that already have a recorded transactionId as SUCCESS
UPDATE "Booking"
SET "paymentStatus" = 'SUCCESS'
WHERE "transactionId" IS NOT NULL AND "paymentStatus" = 'PENDING';

-- CreateIndex: query pattern indexes for admin analytics and filtering
CREATE INDEX IF NOT EXISTS "Booking_paymentStatus_idx" ON "Booking"("paymentStatus");
CREATE INDEX IF NOT EXISTS "Booking_bookedAt_idx" ON "Booking"("bookedAt");
CREATE INDEX IF NOT EXISTS "Booking_transactionId_idx" ON "Booking"("transactionId");
