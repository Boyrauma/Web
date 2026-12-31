import { normalizePhoneKey } from "../utils/phone.js";

// Keep customer profiles without bookings and customers whose profile was deleted.
// Compute totals before filtering and fetch details only for the visible histories.
export async function customerPage(db, query, bookingInclude) {
  const all = query === null;
  const pageSize = all ? null : Math.max(10, Math.min(50, Number.parseInt(query.pageSize, 10) || 10));
  const requestedPage = Math.max(1, Math.min(2147483647, Number.parseInt(query?.page, 10) || 1));
  const status = typeof query?.status === "string" ? query.status : "all";
  const search = typeof query?.search === "string" ? query.search.trim().slice(0, 120) : "";
  const phone = normalizePhoneKey(search);

  // The phone key mirrors normalizePhoneKey. User input stays in bound parameters.
  const rows = await db.$queryRaw`
    WITH normalized AS MATERIALIZED (
      SELECT id, status, "createdAt", "tripDate",
        regexp_replace(regexp_replace("phoneNumber", '[^0-9+]', '', 'g'),
          '^(?:[+]84|0084)(?=(?:[35789][0-9]{8}|2[0-9]{9})$)', '0') AS key
      FROM "BookingRequest"
    ), stats AS (
      SELECT key, count(*)::int AS "bookingCount",
        (count(*) FILTER (WHERE status = 'completed'))::int AS "completedCount",
        (count(*) FILTER (WHERE status IN ('canceled','cancelled')))::int AS "canceledCount",
        (count(*) FILTER (WHERE status IN ('new','called_back','confirmed','assigned','scheduled')))::int AS "activeBookingCount",
        max("createdAt") AS "lastBookingAt", max("tripDate") AS "lastTripDate",
        (array_agg(id ORDER BY "createdAt" DESC, id DESC))[1] AS "latestId"
      FROM normalized WHERE key <> '' GROUP BY key
    ), directory AS (
      SELECT COALESCE(c.id, 'phone-' || s.key) AS id, c.id AS "profileId",
        COALESCE(c."phoneKey", s.key) AS "phoneKey",
        COALESCE(c."fullName", b."customerName") AS "fullName",
        COALESCE(c."phoneNumber", b."phoneNumber") AS "phoneNumber",
        COALESCE(c.status,'regular') AS status, COALESCE(c.note,'') AS note,
        COALESCE(c."createdAt", b."createdAt") AS "createdAt",
        COALESCE(c."updatedAt", b."updatedAt") AS "updatedAt",
        COALESCE(s."bookingCount",0) AS "bookingCount", COALESCE(s."completedCount",0) AS "completedCount",
        COALESCE(s."canceledCount",0) AS "canceledCount", COALESCE(s."activeBookingCount",0) AS "activeBookingCount",
        s."lastBookingAt", s."lastTripDate", s."latestId",
        concat_ws(' - ', nullif(b."pickupLocation",''), nullif(b."dropoffLocation",'')) AS "latestRoute"
      FROM "Customer" c FULL JOIN stats s ON s.key = c."phoneKey"
      LEFT JOIN "BookingRequest" b ON b.id = s."latestId"
    ), matched AS (
      SELECT *, (${status}::text = 'all' OR status = ${status})
        AND (${search}::text = '' OR
          strpos(lower(concat_ws(' ', "fullName", "phoneNumber", note, "latestRoute")), lower(${search}::text)) > 0 OR
          (length(${phone}::text) >= 3 AND strpos("phoneKey", ${phone}::text) > 0)) AS matches
      FROM directory
    ), counts AS (
      SELECT count(*)::int AS "allTotal", (count(*) FILTER (WHERE matches))::int AS total,
        (count(*) FILTER (WHERE status = 'vip'))::int AS "vipCount",
        (count(*) FILTER (WHERE status = 'watchlist'))::int AS "watchCount",
        (count(*) FILTER (WHERE "bookingCount" >= 2))::int AS "repeatCount"
      FROM matched
    ), bounds AS (
      SELECT *, greatest(1, ceil(total::numeric / ${pageSize}::int)::int) AS "totalPages" FROM counts
    ), visible AS (
      SELECT * FROM matched WHERE matches
      ORDER BY COALESCE("lastBookingAt","updatedAt") DESC, id
      LIMIT ${pageSize}::int OFFSET (SELECT (least(${requestedPage}::int, "totalPages") - 1)::bigint * ${pageSize}::int FROM bounds)
    ), history AS (
      SELECT key, (array_agg(n.id ORDER BY COALESCE(n."tripDate", n."createdAt") DESC, n."createdAt" DESC, n.id DESC))[1:12] AS ids
      FROM normalized n JOIN visible v ON v."phoneKey" = n.key GROUP BY key
    )
    SELECT to_jsonb(bounds) AS counts, v.*, h.ids
    FROM bounds LEFT JOIN visible v ON true LEFT JOIN history h ON h.key = v."phoneKey"
    ORDER BY COALESCE(v."lastBookingAt",v."updatedAt") DESC, v.id
  `;

  const counts = rows[0].counts;
  const ids = [...new Set(rows.flatMap((row) => [...(row.ids ?? []), row.latestId]).filter(Boolean))];
  const bookings = ids.length ? await db.bookingRequest.findMany({
    where: { id: { in: ids } },
    ...(all ? { include: bookingInclude } : {
      select: {
        id: true, customerName: true, phoneNumber: true, tripDate: true, createdAt: true,
        pickupLocation: true, dropoffLocation: true, status: true, note: true,
        assignedVehicle: { select: { name: true } }, assignedDriver: { select: { fullName: true } }
      }
    })
  }) : [];
  const byId = new Map(bookings.map((booking) => [booking.id, booking]));
  const items = rows.filter((row) => row.id).map(({ ids: history, latestId, counts: _counts, matches: _matches, ...profile }) => ({
    ...profile,
    latestBooking: byId.get(latestId) ?? null,
    bookings: (history ?? []).map((id) => byId.get(id)).filter(Boolean)
  }));
  return { items, ...counts, page: Math.min(requestedPage, counts.totalPages), pageSize };
}
