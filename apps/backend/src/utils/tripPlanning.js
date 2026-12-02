const minuteMs = 60_000;

export function getTripOverlapFilters({ tripDate, plannedEndAt }) {
  const tripStartMs = tripDate.getTime();
  const minuteStartMs = Math.floor(tripStartMs / minuteMs) * minuteMs;
  const windowStartMs = plannedEndAt ? tripStartMs : minuteStartMs;
  const windowEndMs = plannedEndAt?.getTime() ?? minuteStartMs + minuteMs;

  return [
    {
      tripDate: { lt: new Date(windowEndMs) },
      plannedEndAt: { gt: new Date(windowStartMs) }
    },
    {
      plannedEndAt: null,
      // A legacy trip reserves the minute it starts in, including the seconds after its recorded start.
      tripDate: {
        gte: new Date(Math.floor(windowStartMs / minuteMs) * minuteMs),
        lt: new Date(Math.ceil(windowEndMs / minuteMs) * minuteMs)
      }
    }
  ];
}

export function getKnownPassengerCount(bookings) {
  return bookings.reduce((total, { passengerCount }) => (
    Number.isInteger(passengerCount) && passengerCount > 0 ? total + passengerCount : total
  ), 0);
}
