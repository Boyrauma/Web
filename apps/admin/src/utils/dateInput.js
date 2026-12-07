const vietnamTimeZone = "Asia/Ho_Chi_Minh";
const vietnamInputFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: vietnamTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});
const vietnamDateFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: vietnamTimeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric"
});
const vietnamDateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  timeZone: vietnamTimeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

export function toVietnamDateTimeInputValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = Object.fromEntries(vietnamInputFormatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function toIsoVietnamDateTime(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return "";

  // The admin form accepts Vietnam wall time, regardless of the device's timezone.
  const date = new Date(`${value}:00+07:00`);
  return toVietnamDateTimeInputValue(date) === value ? date.toISOString() : "";
}

export function getVietnamDayKey(value) {
  return toVietnamDateTimeInputValue(value).slice(0, 10);
}

export function getMonthCalendarDays(dayKey) {
  // Use UTC dates as calendar labels. Convert to Vietnam instants only at the API boundary.
  const firstOfMonth = new Date(`${dayKey.slice(0, 7)}-01T00:00:00Z`);
  const firstCalendarDay = 1 - ((firstOfMonth.getUTCDay() + 6) % 7);
  return Array.from({ length: 42 }, (_, index) =>
    new Date(Date.UTC(firstOfMonth.getUTCFullYear(), firstOfMonth.getUTCMonth(), firstCalendarDay + index))
  );
}

export function formatVietnamDateTime(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? vietnamDateTimeFormatter.format(date) : "Chưa có thời gian";
}

export function bookingNeedsPickupTime(booking) {
  if (typeof booking.pickupTimeConfirmed === "boolean") return !booking.pickupTimeConfirmed;
  return !booking.tripId &&
    !booking.scheduleNotes?.length &&
    !["completed", "canceled", "cancelled"].includes(booking.status);
}

export function formatBookingTripDate(booking) {
  if (!booking.tripDate) return "Chưa có thời gian";
  if (!bookingNeedsPickupTime(booking)) return formatVietnamDateTime(booking.tripDate);

  const date = new Date(booking.tripDate);
  if (Number.isNaN(date.getTime())) return "Chưa có thời gian";
  return `${vietnamDateFormatter.format(date)} · Chưa chốt giờ`;
}

export const toDateTimeInputValue = toVietnamDateTimeInputValue;
export const toExpenseDateInputValue = toDateTimeInputValue;
