export function summarizeTripPassengers(bookings) {
  return bookings.reduce((summary, booking) => {
    if (Number.isInteger(booking.passengerCount) && booking.passengerCount > 0) {
      summary.knownPassengers += booking.passengerCount;
    } else {
      summary.ordersWithoutCount += 1;
    }
    return summary;
  }, { knownPassengers: 0, ordersWithoutCount: 0 });
}
