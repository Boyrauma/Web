-- Keep the originally requested model distinct from dispatch assignments.
ALTER TABLE "BookingRequest" ADD COLUMN "requestedVehicleName" TEXT;
