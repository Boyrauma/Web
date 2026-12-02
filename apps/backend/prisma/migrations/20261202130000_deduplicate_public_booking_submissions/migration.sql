ALTER TABLE "BookingRequest" ADD COLUMN "publicSubmissionKey" TEXT;

CREATE UNIQUE INDEX "BookingRequest_publicSubmissionKey_key" ON "BookingRequest"("publicSubmissionKey");
