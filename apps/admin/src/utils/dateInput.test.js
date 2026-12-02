import assert from "node:assert/strict";
import test from "node:test";
import {
  bookingNeedsPickupTime,
  formatBookingTripDate,
  getVietnamDayKey,
  toIsoVietnamDateTime,
  toVietnamDateTimeInputValue
} from "./dateInput.js";

test("stores the entered Vietnam pickup time as the same instant on round trip", () => {
  const value = "2026-12-12T07:00";
  const stored = toIsoVietnamDateTime(value);
  assert.equal(stored, "2026-12-12T00:00:00.000Z");
  assert.equal(toVietnamDateTimeInputValue(stored), value);
});

test("preserves the Vietnam day at midnight and rejects invalid wall times", () => {
  assert.equal(toIsoVietnamDateTime("2026-12-12T00:05"), "2026-12-11T17:05:00.000Z");
  assert.equal(getVietnamDayKey("2026-12-11T17:05:00.000Z"), "2026-12-12");
  assert.equal(toIsoVietnamDateTime("2026-02-30T12:15"), "");
  assert.equal(toIsoVietnamDateTime("2026-12-12T24:00"), "");
});

test("distinguishes an unconfirmed website date from an explicit 07:00 pickup", () => {
  const tripDate = "2026-12-12T00:00:00.000Z";
  assert.match(formatBookingTripDate({ tripDate, pickupTimeConfirmed: false }), /12\/12\/2026 · Chưa chốt giờ/);
  assert.match(formatBookingTripDate({ tripDate, pickupTimeConfirmed: true }), /07:00/);
  assert.equal(bookingNeedsPickupTime({ tripDate, pickupTimeConfirmed: null, status: "new" }), true);
  assert.equal(bookingNeedsPickupTime({ tripDate, pickupTimeConfirmed: null, status: "confirmed", scheduleNotes: [{ id: "historic" }] }), false);
});
