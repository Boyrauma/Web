import assert from "node:assert/strict";
import test from "node:test";
import { createVehicleSchema, updateVehicleSchema } from "./vehicleSchemas.js";

const editableFields = {
  categoryId: "sedan",
  name: "VinFast Lux A2.0 – Xe gia đình",
  seatCount: 4,
  shortDescription: null,
  description: "Mô tả đã sửa",
  features: ["Điều hòa"],
  isFeatured: false,
  isPublished: true
};

test("vehicle updates accept renamed vehicles without changing the existing slug", () => {
  assert.deepEqual(updateVehicleSchema.parse(editableFields), editableFields);
});

test("vehicle updates discard a slug still submitted by an older admin client", () => {
  assert.deepEqual(
    updateVehicleSchema.parse({ ...editableFields, slug: "vinfast-lux-a2-0-xe-gia-dinh" }),
    editableFields
  );
});

test("vehicle creation still requires and persists the generated slug", () => {
  assert.equal(createVehicleSchema.safeParse(editableFields).success, false);
  const payload = { ...editableFields, slug: "vinfast-lux-a2-0-xe-gia-dinh" };
  assert.deepEqual(createVehicleSchema.parse(payload), payload);
});
