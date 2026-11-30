BEGIN;

-- Install the schema additions previously shipped without a migration.
-- Databases already aligned by Prisma db push can apply this safely as well.
ALTER TABLE "ScheduleNote" ADD COLUMN IF NOT EXISTS "archivedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "ScheduleNote_archivedAt_tripDate_idx"
ON "ScheduleNote"("archivedAt", "tripDate");

CREATE TABLE IF NOT EXISTS "VehicleTripPayment" (
  "id" TEXT NOT NULL,
  "vehicleId" TEXT NOT NULL,
  "scheduleNoteId" TEXT,
  "bookingRequestId" TEXT,
  "title" TEXT NOT NULL,
  "customerName" TEXT,
  "phoneNumber" TEXT,
  "tripDate" TIMESTAMP(3),
  "pickupLocation" TEXT,
  "dropoffLocation" TEXT,
  "amount" DOUBLE PRECISION,
  "paymentStatus" TEXT NOT NULL DEFAULT 'unpaid',
  "collectedAt" TIMESTAMP(3),
  "note" TEXT,
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "VehicleTripPayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "VehicleTripPayment_scheduleNoteId_key"
ON "VehicleTripPayment"("scheduleNoteId");

CREATE UNIQUE INDEX IF NOT EXISTS "VehicleTripPayment_bookingRequestId_key"
ON "VehicleTripPayment"("bookingRequestId");

CREATE INDEX IF NOT EXISTS "VehicleTripPayment_vehicleId_tripDate_idx"
ON "VehicleTripPayment"("vehicleId", "tripDate");

CREATE INDEX IF NOT EXISTS "VehicleTripPayment_paymentStatus_tripDate_idx"
ON "VehicleTripPayment"("paymentStatus", "tripDate");

CREATE INDEX IF NOT EXISTS "VehicleTripPayment_bookingRequestId_idx"
ON "VehicleTripPayment"("bookingRequestId");

CREATE INDEX IF NOT EXISTS "VehicleTripPayment_archivedAt_tripDate_idx"
ON "VehicleTripPayment"("archivedAt", "tripDate");

DO $$
DECLARE
  payment_table regclass := '"VehicleTripPayment"'::regclass;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = payment_table AND conname = 'VehicleTripPayment_vehicleId_fkey'
  ) THEN
    ALTER TABLE "VehicleTripPayment" ADD CONSTRAINT "VehicleTripPayment_vehicleId_fkey"
    FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = payment_table AND conname = 'VehicleTripPayment_scheduleNoteId_fkey'
  ) THEN
    ALTER TABLE "VehicleTripPayment" ADD CONSTRAINT "VehicleTripPayment_scheduleNoteId_fkey"
    FOREIGN KEY ("scheduleNoteId") REFERENCES "ScheduleNote"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = payment_table AND conname = 'VehicleTripPayment_bookingRequestId_fkey'
  ) THEN
    ALTER TABLE "VehicleTripPayment" ADD CONSTRAINT "VehicleTripPayment_bookingRequestId_fkey"
    FOREIGN KEY ("bookingRequestId") REFERENCES "BookingRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END;
$$;

COMMIT;
