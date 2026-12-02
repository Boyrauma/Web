import { toIsoVietnamDateTime } from "./dateInput.js";

const minuteMs = 60_000;
const dayMs = 24 * 60 * minuteMs;
const dispatchStatuses = new Set(["confirmed", "in_progress"]);

export function getDispatchDayWindow(dayKey) {
  const start = Date.parse(toIsoVietnamDateTime(`${dayKey}T00:00`));
  return { start, end: start + dayMs };
}

export function getDispatchEventRange(event) {
  const start = Date.parse(event.date);
  if (!Number.isFinite(start)) return null;
  if (event.kind !== "trip") return { start, end: start + 1 };

  const end = Date.parse(event.plannedEndAt);
  if (end > start) return { start, end };

  // Older trips without an end reserve their starting minute only.
  const startingMinute = Math.floor(start / minuteMs) * minuteMs;
  return { start: startingMinute, end: startingMinute + minuteMs };
}

export function dispatchRangesOverlap(left, right) {
  return Boolean(left && right && left.start < right.end && right.start < left.end);
}

export function tripOverlapsDispatchDay(trip, dayKey) {
  return dispatchRangesOverlap(
    getDispatchEventRange({ kind: "trip", date: trip.tripDate, plannedEndAt: trip.plannedEndAt }),
    getDispatchDayWindow(dayKey)
  );
}

export function deduplicateDispatchEvents(events) {
  const trips = events.filter((event) => event.kind === "trip");
  const tripIds = new Set(trips.map((trip) => trip.sourceId).filter(Boolean));
  const bookingsInTrips = new Set(trips.flatMap((trip) => trip.bookingRequestIds ?? []));
  const currentEvents = events.filter((event) =>
    event.kind === "trip" ||
    (!tripIds.has(event.tripId) && !bookingsInTrips.has(event.bookingRequestId))
  );
  const scheduledBookings = new Set(currentEvents
    .filter((event) => event.kind === "schedule" && event.status === "scheduled" && !event.archived)
    .map((event) => event.bookingRequestId)
    .filter(Boolean));

  return currentEvents.filter((event) =>
    event.kind !== "booking" || !scheduledBookings.has(event.bookingRequestId)
  );
}

export function buildDispatchConflicts(events, window, visibleEventIds) {
  const byResource = new Map();

  for (const event of events) {
    if (event.kind !== "trip" || !dispatchStatuses.has(event.status)) continue;
    const range = getDispatchEventRange(event);
    if (!dispatchRangesOverlap(range, window)) continue;

    for (const [kind, id, name] of [
      ["Xe", event.vehicleId, event.vehicleName],
      ["Tài xế", event.driverId, event.driverName]
    ]) {
      if (!id) continue;
      const resourceKey = `${kind}:${id}`;
      if (!byResource.has(resourceKey)) {
        byResource.set(resourceKey, { id: resourceKey, label: `${kind} · ${name}`, trips: [] });
      }
      byResource.get(resourceKey).trips.push({ event, range });
    }
  }

  const conflicts = [];
  for (const { id, label, trips } of byResource.values()) {
    trips.sort((left, right) => left.range.start - right.range.start);
    const conflictingTrips = new Map();

    for (const [index, left] of trips.entries()) {
      for (let next = index + 1; next < trips.length; next += 1) {
        const right = trips[next];
        if (right.range.start >= left.range.end) break;
        if (left.event.id === right.event.id) continue;
        const overlap = {
          start: Math.max(left.range.start, right.range.start),
          end: Math.min(left.range.end, right.range.end)
        };
        if (!dispatchRangesOverlap(overlap, window)) continue;
        if (!visibleEventIds.has(left.event.id) && !visibleEventIds.has(right.event.id)) continue;
        conflictingTrips.set(left.event.id, left.event);
        conflictingTrips.set(right.event.id, right.event);
      }
    }

    const items = [...conflictingTrips.values()].sort((left, right) => Date.parse(left.date) - Date.parse(right.date));
    if (items.length) conflicts.push({ id, label, items });
  }

  return conflicts;
}
