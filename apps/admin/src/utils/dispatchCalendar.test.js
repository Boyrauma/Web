import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDispatchConflicts,
  deduplicateDispatchEvents,
  getDispatchDayWindow,
  tripOverlapsDispatchDay
} from "./dispatchCalendar.js";

function trip(id, start, end, fields = {}) {
  return {
    kind: "trip",
    id,
    sourceId: id,
    status: "confirmed",
    date: `${start}:00+07:00`,
    plannedEndAt: end ? `${end}:00+07:00` : null,
    vehicleId: "vehicle-1",
    vehicleName: "Xe 1",
    driverId: "driver-1",
    driverName: "Tài xế 1",
    ...fields
  };
}

test("recognizes a trip continuing across midnight in Vietnam and excludes an exact midnight end", () => {
  const overnight = {
    tripDate: "2026-12-01T16:30:00Z",
    plannedEndAt: "2026-12-01T19:00:00Z"
  };
  assert.equal(tripOverlapsDispatchDay(overnight, "2026-12-01"), true);
  assert.equal(tripOverlapsDispatchDay(overnight, "2026-12-02"), true);
  assert.equal(tripOverlapsDispatchDay(overnight, "2026-12-03"), false);
  assert.equal(tripOverlapsDispatchDay({
    ...overnight,
    plannedEndAt: "2026-12-01T17:00:00Z"
  }, "2026-12-02"), false);
});

test("flags overlapping active trips across midnight even when one is hidden by search", () => {
  const first = trip("overnight", "2026-12-01T20:00", "2026-12-02T02:00");
  const second = trip("after-midnight", "2026-12-02T01:00", "2026-12-02T04:00", { status: "in_progress" });
  const third = trip("draft", "2026-12-02T01:00", "2026-12-02T04:00", { status: "draft" });
  const note = { ...second, kind: "schedule", id: "note-for-trip" };
  const bookings = [first, second, third, note];
  const onlySecondVisible = new Set([second.id]);

  assert.deepEqual(buildDispatchConflicts(bookings, getDispatchDayWindow("2026-12-01"), onlySecondVisible), []);
  assert.deepEqual(buildDispatchConflicts(bookings, getDispatchDayWindow("2026-12-02"), onlySecondVisible), [
    { id: "Xe:vehicle-1", label: "Xe · Xe 1", items: [first, second] },
    { id: "Tài xế:driver-1", label: "Tài xế · Tài xế 1", items: [first, second] }
  ]);
});

test("allows adjacent trips and checks older rows only within their starting minute", () => {
  const first = trip("a", "2026-12-02T10:00", "2026-12-02T11:00");
  const second = trip("b", "2026-12-02T11:00", "2026-12-02T12:00");
  const old = trip("old", "2026-12-02T11:00", null, { date: "2026-12-02T11:00:25+07:00" });
  const window = getDispatchDayWindow("2026-12-02");
  assert.deepEqual(buildDispatchConflicts([first, second], window, new Set([first.id, second.id])), []);
  const conflicts = buildDispatchConflicts([first, second, old], window, new Set([old.id]));
  assert.deepEqual(conflicts.map(({ items }) => items.map(({ id }) => id)), [["b", "old"], ["b", "old"]]);
});

test("shows the most advanced available stage and keeps standalone and archived notes", () => {
  const booking = { kind: "booking", id: "order-1", bookingRequestId: "1" };
  const note = { kind: "schedule", id: "note-1", bookingRequestId: "1", status: "scheduled" };
  const linkedTrip = trip("trip-1", "2026-12-02T11:00", "2026-12-02T12:00", { bookingRequestIds: ["1", "2"] });
  const linkedNote = { kind: "schedule", id: "note-2", bookingRequestId: "2", tripId: linkedTrip.id };
  const unlinkedNote = { kind: "schedule", id: "no-order", status: "scheduled" };

  assert.deepEqual(deduplicateDispatchEvents([booking, note, linkedTrip, linkedNote, unlinkedNote]), [linkedTrip, unlinkedNote]);
  assert.deepEqual(deduplicateDispatchEvents([booking, note, unlinkedNote]), [note, unlinkedNote]);
  assert.deepEqual(deduplicateDispatchEvents([booking, { ...note, archived: true }]).map(({ id }) => id), ["order-1", "note-1"]);
});
