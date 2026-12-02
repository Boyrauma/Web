-- NULL preserves legacy bookings whose pickup time was not tracked explicitly.
ALTER TABLE "BookingRequest" ADD COLUMN IF NOT EXISTS "pickupTimeConfirmed" BOOLEAN;
