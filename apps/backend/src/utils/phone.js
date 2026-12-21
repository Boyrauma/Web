export function normalizePhoneKey(phoneNumber = "") {
  const compact = String(phoneNumber ?? "").replace(/[^\d+]/g, "");
  // Vietnamese mobiles and landlines only. Keep the original number for display.
  return compact.replace(/^(?:\+84|0084)([35789]\d{8}|2\d{9})$/, "0$1");
}
