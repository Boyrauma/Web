import assert from "node:assert/strict";
import test from "node:test";
import { getKnownPassengerCount, getTripOverlapFilters } from "./tripPlanning.js";

function tripWindow(start, end) {
  return {
    tripDate: new Date(`2026-12-03T${start}+07:00`),
    plannedEndAt: end ? new Date(`2026-12-03T${end}+07:00`) : null
  };
}

function matchesOverlapFilters(currentTrip, otherTrip) {
  const [{ tripDate: startFilter, plannedEndAt: endFilter }, { tripDate: legacyFilter }] =
    getTripOverlapFilters(currentTrip);

  if (otherTrip.plannedEndAt) {
    return otherTrip.tripDate < startFilter.lt && otherTrip.plannedEndAt > endFilter.gt;
  }
  return otherTrip.tripDate >= legacyFilter.gte && otherTrip.tripDate < legacyFilter.lt;
}

test("intersecting trip windows conflict and back-to-back trips can share a resource", () => {
  const trip = tripWindow("08:00:00", "10:00:00");

  assert.equal(matchesOverlapFilters(trip, tripWindow("09:00:00", "11:00:00")), true);
  assert.equal(matchesOverlapFilters(trip, tripWindow("07:00:00", "11:00:00")), true);
  assert.equal(matchesOverlapFilters(trip, tripWindow("07:00:00", "08:00:00")), false);
  assert.equal(matchesOverlapFilters(trip, tripWindow("10:00:00", "11:00:00")), false);
});

test("a legacy trip with unknown end only conflicts in its departure minute", () => {
  const legacyTrip = tripWindow("09:00:44");

  assert.equal(matchesOverlapFilters(legacyTrip, tripWindow("09:00:10")), true);
  assert.equal(matchesOverlapFilters(legacyTrip, tripWindow("08:00:00", "09:00:01")), true);
  assert.equal(matchesOverlapFilters(legacyTrip, tripWindow("08:00:00", "09:00:00")), false);
  assert.equal(matchesOverlapFilters(legacyTrip, tripWindow("09:01:00", "11:00:00")), false);
  assert.equal(matchesOverlapFilters(tripWindow("08:00:00", "09:00:01"), legacyTrip), true);
});

test("capacity adds only recorded positive integer guest counts", () => {
  const bookings = [
    { passengerCount: 8 },
    { passengerCount: null },
    { passengerCount: 17 },
    { passengerCount: 0 },
    { passengerCount: -3 },
    {}
  ];

  assert.equal(getKnownPassengerCount(bookings), 25);
});
