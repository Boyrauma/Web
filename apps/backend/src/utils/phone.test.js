import test from "node:test";
import assert from "node:assert/strict";
import { normalizePhoneKey } from "./phone.js";
import { createCustomerBooking } from "../services/createCustomerBooking.js";

test("Vietnamese mobile and landline keys unify local and international formats only", () => {
  for (const input of ["0901 234 567", "+84 901.234.567", "0084 901 234 567"]) {
    assert.equal(normalizePhoneKey(input), "0901234567");
  }
  assert.equal(normalizePhoneKey("+84 24 1234 5678"), "02412345678");
  assert.equal(normalizePhoneKey("+1 202 555 0123"), "+12025550123");
  assert.equal(normalizePhoneKey("+84 90"), "+8490");
});

test("bookings share the profile but keep the entered phone and requested model", async () => {
  const keys = [];
  const tx = {
    customer: { upsert: ({ where }) => keys.push(where.phoneKey) },
    bookingRequest: { create: ({ data }) => data }
  };
  for (const phoneNumber of ["0901234567", "+84901234567"]) {
    const entry = await createCustomerBooking(tx, { phoneNumber, requestedVehicleName: "Santa Fe" });
    assert.equal(entry.phoneNumber, phoneNumber);
    assert.equal(entry.requestedVehicleName, "Santa Fe");
    assert.equal(entry.assignedVehicleId, undefined);
  }
  assert.deepEqual(keys, ["0901234567", "0901234567"]);
});
