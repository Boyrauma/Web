import { normalizePhoneKey } from "../utils/phone.js";

export async function createCustomerBooking(tx, data, include) {
  const { customerName, phoneNumber } = data;
  const phoneKey = normalizePhoneKey(phoneNumber);

  if (phoneKey) {
    await tx.customer.upsert({
      where: { phoneKey },
      update: { fullName: customerName, phoneNumber },
      create: { fullName: customerName, phoneNumber, phoneKey }
    });
  }

  return tx.bookingRequest.create({ data, include });
}
