// Match the calendar's half-open day/week in Vietnam (UTC+7).
export function dispatchWindow(view, day) {
  if (!["today", "week", "day"].includes(view) || !/^\d{4}-\d\d-\d\d$/.test(day)) return null;
  const date = new Date(`${day}T00:00:00Z`);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== day) return null;
  if (view === "week") date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  const start = new Date(+date - 7 * 3600000);
  const end = new Date(+start + (view === "week" ? 7 : 1) * 86400000);
  return { gte: start, lt: end };
}

export function dispatchTripFilter(view, range) {
  if (view === "today") {
    // Previous starts can still be overdue or running. Never drop an open trip at midnight.
    return { OR: [
      { status: "in_progress" },
      { status: "confirmed", tripDate: { lt: range.lt } },
      { status: "draft", ...overlapFilter(range) }
    ] };
  }
  return overlapFilter(range);
}

function overlapFilter({ gte, lt }) {
  return { tripDate: { lt }, OR: [{ tripDate: { gte } }, { plannedEndAt: { gt: gte } }] };
}
