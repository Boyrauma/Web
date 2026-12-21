import test from "node:test";
import assert from "node:assert/strict";
import { dispatchWindow, dispatchTripFilter } from "./dispatchWindow.js";

test("dispatch window uses Vietnam midnight and a Monday week across year boundaries", () => {
  const { gte, lt } = dispatchWindow("week", "2027-01-01");
  assert.equal(gte.toISOString(), "2026-12-27T17:00:00.000Z");
  assert.equal(lt.toISOString(), "2027-01-03T17:00:00.000Z");
  assert.equal(dispatchWindow("week", "2027-02-29"), null);
  assert.equal(dispatchWindow("day", ""), null);
});

test("calendar includes overnight trips and today's alerts retain overdue departures", () => {
  const range = dispatchWindow("day", "2026-12-21");
  assert.equal(range.lt - range.gte, 86400000);
  const calendar = dispatchTripFilter("day", range);
  assert.deepEqual(calendar.OR[1], { plannedEndAt: { gt: range.gte } });
  const today = dispatchTripFilter("today", range);
  assert.deepEqual(today.OR[0], { status: "in_progress" });
  assert.deepEqual(today.OR[1], { status: "confirmed", tripDate: { lt: range.lt } });
});
