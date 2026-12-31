import { useEffect, useState } from "react";
import { fetchAdminBookings, fetchScheduleNotes, fetchTrips } from "../services/api";
import { formatVietnamDateTime } from "../utils/dateInput";

export default function OperationLinkPicker({ token, name, value, onChange, view = "expense" }) {
  const trip = name === "tripId";
  const schedule = name === "scheduleNoteId";
  const label = schedule ? "Lịch xe" : trip ? "Chuyến đi" : "Đơn đặt xe";
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    setResult(null);
    const timer = window.setTimeout(async () => {
      try {
        const params = { view, search, page, selectedId: value || "" };
        const data = schedule
          ? await fetchScheduleNotes(token, "active", params)
          : await (trip ? fetchTrips : fetchAdminBookings)(token, params);
        if (active) setResult(data);
      } catch {
        if (active) setFailed(true);
      }
    }, search ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [token, view, trip, schedule, search, page, value, retry]);

  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-bold text-admin-ink">{label}</legend>
      <input type="search" className="admin-field" aria-label={`Tìm ${label.toLowerCase()}`}
        placeholder={trip ? "Tìm tên chuyến, điểm đón hoặc điểm đến" : "Tìm theo tên khách, số điện thoại hoặc địa điểm"}
        value={search} maxLength={120}
        onChange={(event) => { setSearch(event.target.value); setPage(1); }}
        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
      />
      {failed ? (
        <p role="alert" className="text-sm">Không tải được danh sách. <button type="button" className="underline" onClick={() => setRetry((n) => n + 1)}>Thử lại</button></p>
      ) : (
        <select className="admin-select" aria-label={label} name={name} value={value || ""} disabled={!result}
          onChange={(event) => onChange(event, result.items.find((item) => item.id === event.target.value))}>
          <option value="">{!result ? "Đang tải…" : schedule ? "Không gắn lịch" : trip ? "Không gắn chuyến" : "Không gắn đơn"}</option>
          {result?.items.map((item) => (
            <option key={item.id} value={item.id}>{item.title || item.customerName} · {item.tripDate ? formatVietnamDateTime(item.tripDate) : "Chưa có thời gian"}</option>
          ))}
        </select>
      )}
      {result && !result.items.length && <p className="text-sm">Không có kết quả phù hợp.</p>}
      {result && (page > 1 || result.hasMore) && (
        <div className="flex items-center justify-between text-sm">
          <button type="button" className="p-2 disabled:opacity-40" disabled={page === 1} onClick={() => setPage(page - 1)}>Trước</button>
          <span>Trang {page}</span>
          <button type="button" className="p-2 disabled:opacity-40" disabled={!result.hasMore} onClick={() => setPage(page + 1)}>Tiếp</button>
        </div>
      )}
    </fieldset>
  );
}
