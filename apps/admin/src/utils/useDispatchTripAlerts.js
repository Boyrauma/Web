import { useEffect, useMemo, useState } from "react";

const maxTimeoutMs = 2_147_483_647;

function getInstant(value) {
  if (value instanceof Date) return value.getTime();
  return typeof value === "string" ? Date.parse(value) : NaN;
}

function getAlertCandidates(trips) {
  const candidates = [];
  for (const trip of trips) {
    if (trip.status !== "confirmed" && trip.status !== "in_progress") continue;

    const start = getInstant(trip.tripDate);
    if (trip.status === "confirmed") {
      if (Number.isFinite(start)) candidates.push({ trip, kind: "not_started", deadline: start });
      continue;
    }

    const end = getInstant(trip.plannedEndAt);
    candidates.push(end > start
      ? { trip, kind: "not_finished", deadline: end }
      : { trip, kind: "missing_end", deadline: null });
  }

  return candidates.sort((left, right) => {
    if (left.deadline === right.deadline) return 0;
    return (left.deadline ?? Infinity) - (right.deadline ?? Infinity);
  });
}

function filterActiveAlerts(candidates, now) {
  return candidates.filter(({ deadline }) => deadline === null || deadline < now);
}

export function classifyDispatchTripAlerts(trips, now = Date.now()) {
  return filterActiveAlerts(getAlertCandidates(trips), now);
}

export function useDispatchTripAlerts(trips, enabled) {
  const [now, setNow] = useState(Date.now);
  const candidates = useMemo(() => enabled ? getAlertCandidates(trips) : [], [trips, enabled]);
  const nextDeadline = candidates.find(({ deadline }) => deadline !== null && deadline >= now)?.deadline;

  useEffect(() => {
    if (!enabled) return undefined;

    function syncClock() {
      setNow(Date.now());
    }
    function onVisibilityChange() {
      if (document.visibilityState === "visible") syncClock();
    }

    syncClock();
    window.addEventListener("focus", syncClock);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("focus", syncClock);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || nextDeadline === undefined) return undefined;

    // A trip becomes overdue only after the deadline, not at the same instant.
    const delay = Math.min(maxTimeoutMs, Math.max(1, nextDeadline - Date.now() + 1));
    const timer = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [enabled, nextDeadline, now]);

  return useMemo(() => filterActiveAlerts(candidates, now), [candidates, now]);
}
