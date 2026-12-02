import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  formatVietnamDateTime as formatDateTime,
  getVietnamDayKey,
  toIsoVietnamDateTime,
  toVietnamDateTimeInputValue as toDateTimeInputValue
} from "../utils/dateInput";
import AdminPagination, { PAGE_SIZE, getPageSlice } from "./AdminPagination";

const paymentStatusOptions = [
  { value: "unpaid", label: "Chưa thu" },
  { value: "paid", label: "Đã thu" }
];

const scheduleLifecycleOptions = [
  { value: "completed", label: "Hoàn thành" },
  { value: "cancelled", label: "Hủy" }
];

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "Chưa ghi tiền";

  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0
  }).format(Number(value));
}

function getDayKey(value) {
  return getVietnamDayKey(value) || "unknown";
}

function getMonthKey(value) {
  return getVietnamDayKey(value).slice(0, 7);
}

function getBookingCreatedAt(item) {
  return item.booking?.createdAt ?? item.payment?.bookingRequest?.createdAt ?? null;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getPaymentStatusLabel(status) {
  return paymentStatusOptions.find((item) => item.value === status)?.label ?? status;
}

function getPaymentStatusClass(status) {
  return status === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700";
}

function getScheduleStatusLabel(status) {
  return scheduleLifecycleOptions.find((item) => item.value === status)?.label ?? status;
}

function getScheduleStatusClass(status) {
  if (status === "completed") return "bg-sky-100 text-sky-700";
  if (status === "cancelled") return "bg-rose-100 text-rose-700";
  return "bg-slate-200 text-slate-700";
}

function getSourceBadge(item) {
  if (getLinkedBookingId(item)) {
    return { label: "Đơn đặt xe", className: "bg-sky-100 text-sky-700" };
  }

  return {
    label: item.scheduleNote || item.payment?.scheduleNoteId ? "Lịch xe" : "Phát sinh",
    className: "bg-violet-100 text-violet-700"
  };
}

function getLinkedBookingId(item) {
  return item.payment?.bookingRequestId ??
    item.payment?.scheduleNote?.bookingRequestId ??
    item.scheduleNote?.bookingRequestId ??
    item.booking?.id;
}

function hasPaymentDraft(form) {
  return Boolean(
    form.title || form.customerName || form.phoneNumber || form.tripDate ||
    form.pickupLocation || form.dropoffLocation || form.note ||
    (form.amount != null && form.amount !== "") || form.paymentStatus === "paid"
  );
}

function getAmountError({ amount, paymentStatus }, input) {
  const isBlank = amount == null || String(amount).trim() === "";
  const numericAmount = Number(amount);
  if (input?.validity.badInput || (!isBlank && (!Number.isFinite(numericAmount) || numericAmount < 0))) {
    return "Số tiền phải là số hợp lệ từ 0 đồng trở lên.";
  }
  if (paymentStatus === "paid" && (isBlank || numericAmount <= 0)) {
    return "Nhập số tiền lớn hơn 0 đồng trước khi đánh dấu đã thu.";
  }
  return "";
}

function createInlineDraft(payment) {
  return {
    scheduleNoteId: payment.scheduleNoteId ?? "",
    bookingRequestId: payment.bookingRequestId ?? payment.scheduleNote?.bookingRequestId ?? "",
    vehicleId: payment.vehicleId ?? "",
    title: payment.title ?? "",
    customerName:
      payment.customerName ??
      payment.scheduleNote?.customerName ??
      payment.bookingRequest?.customerName ??
      "",
    phoneNumber:
      payment.phoneNumber ??
      payment.scheduleNote?.phoneNumber ??
      payment.bookingRequest?.phoneNumber ??
      "",
    tripDate: toDateTimeInputValue(payment.tripDate),
    pickupLocation:
      payment.pickupLocation ??
      payment.scheduleNote?.pickupLocation ??
      payment.bookingRequest?.pickupLocation ??
      "",
    dropoffLocation:
      payment.dropoffLocation ??
      payment.scheduleNote?.dropoffLocation ??
      payment.bookingRequest?.dropoffLocation ??
      "",
    amount: payment.amount ?? "",
    paymentStatus: payment.paymentStatus ?? "unpaid",
    scheduleStatus: payment.scheduleNote?.status ?? "completed",
    note: payment.note ?? ""
  };
}

function createInlineDraftFromSource(item, fallbackVehicleId = "") {
  const note = item.scheduleNote;
  const booking = item.booking;

  return {
    scheduleNoteId: note?.id ?? "",
    bookingRequestId: booking?.id ?? note?.bookingRequestId ?? "",
    vehicleId: note?.vehicleId ?? booking?.assignedVehicleId ?? fallbackVehicleId,
    title:
      note?.title?.trim() ||
      (booking?.customerName?.trim() ? `Tiền xe - ${booking.customerName.trim()}` : "Tiền xe"),
    customerName: note?.customerName ?? booking?.customerName ?? "",
    phoneNumber: note?.phoneNumber ?? booking?.phoneNumber ?? "",
    tripDate: toDateTimeInputValue(item.tripDate),
    pickupLocation: note?.pickupLocation ?? booking?.pickupLocation ?? "",
    dropoffLocation: note?.dropoffLocation ?? booking?.dropoffLocation ?? "",
    amount: "",
    paymentStatus: "unpaid",
    scheduleStatus: note?.status ?? "completed",
    note: note?.note ?? booking?.note ?? ""
  };
}

function buildPaymentItems(scheduleNotes = [], bookings = [], payments = [], linkedPayments = payments) {
  const paymentByScheduleNoteId = new Map(
    payments.filter((item) => item.scheduleNoteId).map((item) => [item.scheduleNoteId, item])
  );
  const paymentByBookingId = new Map(
    payments.filter((item) => item.bookingRequestId).map((item) => [item.bookingRequestId, item])
  );
  const linkedPaymentByScheduleNoteId = new Map(
    linkedPayments.filter((item) => item.scheduleNoteId).map((item) => [item.scheduleNoteId, item])
  );
  const linkedPaymentByBookingId = new Map(
    linkedPayments.filter((item) => item.bookingRequestId).map((item) => [item.bookingRequestId, item])
  );
  const scheduleNoteByBookingId = new Map(
    scheduleNotes.filter((item) => item.bookingRequestId).map((item) => [item.bookingRequestId, item])
  );

  const scheduleItems = scheduleNotes.map((note) => {
    const payment =
      paymentByScheduleNoteId.get(note.id) ??
      (note.bookingRequestId ? paymentByBookingId.get(note.bookingRequestId) ?? null : null);

    const hiddenLinkedPayment =
      linkedPaymentByScheduleNoteId.get(note.id) ??
      (note.bookingRequestId ? linkedPaymentByBookingId.get(note.bookingRequestId) ?? null : null);

    if (!payment && hiddenLinkedPayment && (hiddenLinkedPayment.paymentStatus === "paid" || hiddenLinkedPayment.archivedAt)) {
      return null;
    }

    return {
      id: payment?.id ?? `schedule-${note.id}`,
      kind: "schedule",
      payment,
      scheduleNote: note,
      booking: note.bookingRequest ?? null,
      tripDate: payment?.tripDate ?? note.tripDate,
      createdAt: payment?.createdAt ?? note.createdAt
    };
  }).filter(Boolean);

  const bookingItems = bookings
    .filter((booking) => !scheduleNoteByBookingId.has(booking.id))
    .map((booking) => {
      const payment = paymentByBookingId.get(booking.id) ?? null;
      const hiddenLinkedPayment = linkedPaymentByBookingId.get(booking.id) ?? null;

      if (!payment && hiddenLinkedPayment && (hiddenLinkedPayment.paymentStatus === "paid" || hiddenLinkedPayment.archivedAt)) {
        return null;
      }

      return {
        id: payment?.id ?? `booking-${booking.id}`,
        kind: "booking",
        payment,
        scheduleNote: null,
        booking,
        tripDate: payment?.tripDate ?? booking.tripDate,
        createdAt: payment?.createdAt ?? booking.createdAt
      };
    })
    .filter(Boolean);

  const scheduleIds = new Set(scheduleNotes.map((item) => item.id));
  const bookingIds = new Set(bookings.map((item) => item.id));

  const manualItems = payments
    .filter(
      (item) =>
        (!item.scheduleNoteId || !scheduleIds.has(item.scheduleNoteId)) &&
        (!item.bookingRequestId || !bookingIds.has(item.bookingRequestId))
    )
    .map((item) => ({
      id: item.id,
      kind: "manual",
      payment: item,
      scheduleNote: null,
      booking: null,
      tripDate: item.tripDate,
      createdAt: item.createdAt
    }));

  return [...scheduleItems, ...bookingItems, ...manualItems].sort((left, right) => {
    const leftTime = left.tripDate ? new Date(left.tripDate).getTime() : Number.MAX_SAFE_INTEGER;
    const rightTime = right.tripDate ? new Date(right.tripDate).getTime() : Number.MAX_SAFE_INTEGER;

    if (leftTime !== rightTime) return leftTime - rightTime;
    return new Date(right.createdAt ?? 0).getTime() - new Date(left.createdAt ?? 0).getTime();
  });
}

function exportItemsToExcel(items) {
  const rows = items
    .map((item) => {
      const payment = item.payment;
      const note = item.scheduleNote;
      const booking = item.booking;

      const vehicleName =
        payment?.vehicle?.name ?? note?.vehicle?.name ?? booking?.assignedVehicle?.name ?? "Chưa gán xe";
      const title =
        payment?.title ??
        note?.title ??
        (booking?.customerName ? `Tiền xe - ${booking.customerName}` : "Tiền xe");
      const customerName =
        payment?.customerName ?? note?.customerName ?? booking?.customerName ?? "Chưa ghi tên";
      const phoneNumber =
        payment?.phoneNumber ??
        note?.phoneNumber ??
        booking?.phoneNumber ??
        "Chưa ghi số điện thoại";
      const pickupLocation =
        payment?.pickupLocation ??
        note?.pickupLocation ??
        booking?.pickupLocation ??
        "Chưa có điểm đón";
      const dropoffLocation =
        payment?.dropoffLocation ??
        note?.dropoffLocation ??
        booking?.dropoffLocation ??
        "Chưa có điểm trả";
      const bookingCreatedAt = getBookingCreatedAt(item);
      const noteText = payment?.note ?? note?.note ?? booking?.note ?? "";

      return `
        <tr class="data-row">
          <td class="cell">${escapeHtml(vehicleName)}</td>
          <td class="cell">${escapeHtml(title)}</td>
          <td class="cell">${escapeHtml(customerName)}</td>
          <td class="cell phone-cell">="${escapeHtml(phoneNumber)}"</td>
          <td class="cell">${escapeHtml(formatDateTime(item.tripDate))}</td>
          <td class="cell">${escapeHtml(formatDateTime(bookingCreatedAt))}</td>
          <td class="cell">${escapeHtml(pickupLocation)}</td>
          <td class="cell">${escapeHtml(dropoffLocation)}</td>
          <td class="cell">${escapeHtml(getPaymentStatusLabel(payment?.paymentStatus ?? "unpaid"))}</td>
          <td class="cell">${escapeHtml(formatCurrency(payment?.amount))}</td>
          <td class="cell note-cell">${escapeHtml(noteText)}</td>
        </tr>
      `;
    })
    .join("");

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <style>
          body {
            font-family: Arial, sans-serif;
            background: #ffffff;
            color: #14233c;
          }

          .report-wrap {
            padding: 20px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }

          .report-cell {
            border: 1px solid #b8c4d6;
            padding: 10px 8px;
            text-align: center;
            vertical-align: middle;
          }

          .report-title-cell {
            background: #eef3f9;
            color: #14233c;
            font-size: 20px;
            font-weight: 700;
          }

          .report-subtitle-cell {
            background: #f8fafc;
            color: #5b6880;
            font-size: 11px;
          }

          .head-cell {
            background: #1f3352;
            color: #ffffff;
            border: 1px solid #b8c4d6;
            padding: 10px 8px;
            font-size: 11px;
            font-weight: 700;
            text-align: center;
            vertical-align: middle;
          }

          .cell {
            border: 1px solid #cfd7e3;
            padding: 10px 8px;
            font-size: 11px;
            text-align: center;
            vertical-align: middle;
            word-wrap: break-word;
            white-space: normal;
          }

          .data-row:nth-child(even) .cell {
            background: #f7f9fc;
          }

          .phone-cell {
            mso-number-format: "\\@";
            text-align: center;
            vertical-align: middle;
          }

          .note-cell {
            white-space: pre-wrap;
          }
        </style>
      </head>
      <body>
        <div class="report-wrap">
          <table>
            <thead>
              <tr>
                <th class="report-cell report-title-cell" colspan="11">Báo cáo tiền xe</th>
              </tr>
              <tr>
                <th class="report-cell report-subtitle-cell" colspan="11">Ngày xuất: ${escapeHtml(
                  formatDateTime(new Date())
                )}</th>
              </tr>
              <tr>
                <th class="head-cell">Xe</th>
                <th class="head-cell">Tiêu đề</th>
                <th class="head-cell">Khách hàng</th>
                <th class="head-cell">Số điện thoại</th>
                <th class="head-cell">Thời gian đi</th>
                <th class="head-cell">Tạo booking</th>
                <th class="head-cell">Điểm đón</th>
                <th class="head-cell">Điểm trả</th>
                <th class="head-cell">Trạng thái thu</th>
                <th class="head-cell">Số tiền</th>
                <th class="head-cell">Ghi chú</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </body>
    </html>
  `;

  const blob = new Blob([`\ufeff${html}`], {
    type: "application/vnd.ms-excel;charset=utf-8;"
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `tien-xe-${getVietnamDayKey(new Date())}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
export default function VehicleTripPaymentsTab({
  payments,
  linkedPayments,
  scheduleNotes,
  bookings,
  vehicles,
  tripPaymentForm,
  editingTripPaymentId,
  savingTripPayment,
  handleTripPaymentFormChange,
  handleCreateTripPayment,
  handleCreateInlineTripPayment,
  handleInlineUpdateTripPayment,
  handleDeleteTripPayment,
  resetTripPaymentForm,
  handleDeleteBooking,
  handleDeleteScheduleNote,
  focusedBookingIds,
  onClearFocusedBookings
}) {
  const defaultFilters = {
    vehicleFilterId: "all",
    selectedDate: "",
    selectedMonth: ""
  };
  const [vehicleFilterId, setVehicleFilterId] = useState("all");
  const [draftVehicleFilterId, setDraftVehicleFilterId] = useState(defaultFilters.vehicleFilterId);
  const [selectedDate, setSelectedDate] = useState(defaultFilters.selectedDate);
  const [selectedMonth, setSelectedMonth] = useState(defaultFilters.selectedMonth);
  const [draftSelectedDate, setDraftSelectedDate] = useState(defaultFilters.selectedDate);
  const [draftSelectedMonth, setDraftSelectedMonth] = useState(defaultFilters.selectedMonth);
  const [inlineEditingId, setInlineEditingId] = useState("");
  const [inlineDraft, setInlineDraft] = useState(null);
  const [inlineAmountError, setInlineAmountError] = useState("");
  const [manualAmountError, setManualAmountError] = useState("");
  const [savingInlineId, setSavingInlineId] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [manualFormOpen, setManualFormOpen] = useState(() => hasPaymentDraft(tripPaymentForm));
  const manualFormId = useId();
  const manualAmountErrorId = useId();
  const inlineAmountErrorId = useId();
  const manualAmountField = useRef(null);
  const inlineAmountField = useRef(null);
  const manualFormHeading = useRef(null);
  const manualFormToggle = useRef(null);
  const hasFocusedBookings = Boolean(focusedBookingIds?.length);
  const showManualForm = !hasFocusedBookings && (manualFormOpen || Boolean(editingTripPaymentId));

  const paymentItems = useMemo(
    () => buildPaymentItems(scheduleNotes, bookings, payments, linkedPayments),
    [bookings, linkedPayments, payments, scheduleNotes]
  );

  const filteredItems = useMemo(
    () => {
      const focusedBookingIdSet = new Set(focusedBookingIds);

      return paymentItems.filter((item) => {
        if (focusedBookingIdSet.size && !focusedBookingIdSet.has(getLinkedBookingId(item))) {
          return false;
        }

        const vehicleId =
          item.payment?.vehicleId ??
          item.scheduleNote?.vehicleId ??
          item.booking?.assignedVehicleId ??
          "";

        const matchVehicle =
          vehicleFilterId === "all"
            ? true
            : vehicleFilterId === "unassigned"
              ? !vehicleId
              : vehicleId === vehicleFilterId;
        const referenceDate = item.tripDate ?? item.createdAt;
        const dayKey = getDayKey(referenceDate);
        const monthKey = getMonthKey(referenceDate);
        const matchTime = selectedDate
          ? dayKey === selectedDate
          : selectedMonth
            ? monthKey === selectedMonth
            : true;

        return matchVehicle && matchTime;
      });
    },
    [focusedBookingIds, paymentItems, selectedDate, selectedMonth, vehicleFilterId]
  );
  const visibleItems = useMemo(
    () =>
      [...filteredItems].sort((left, right) => {
        const leftTime = new Date(left.tripDate ?? left.createdAt ?? 0).getTime();
        const rightTime = new Date(right.tripDate ?? right.createdAt ?? 0).getTime();
        return rightTime - leftTime;
      }),
    [filteredItems]
  );
  const totalPages = Math.max(1, Math.ceil(visibleItems.length / PAGE_SIZE));
  const paginatedItems = useMemo(
    () => getPageSlice(visibleItems, currentPage, PAGE_SIZE),
    [currentPage, visibleItems]
  );

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  useEffect(() => {
    setVehicleFilterId("all");
    setDraftVehicleFilterId("all");
    setSelectedDate("");
    setSelectedMonth("");
    setDraftSelectedDate("");
    setDraftSelectedMonth("");
    setInlineEditingId("");
    setInlineDraft(null);
    setCurrentPage(1);
    if (focusedBookingIds?.length) setManualFormOpen(false);
  }, [focusedBookingIds]);

  useEffect(() => {
    if (showManualForm) manualFormHeading.current?.focus();
  }, [editingTripPaymentId, showManualForm]);

  function handleInlineFieldChange(event) {
    const { name, value } = event.target;
    if (name === "amount" || name === "paymentStatus") setInlineAmountError("");
    setInlineDraft((current) => (current ? { ...current, [name]: value } : current));
  }

  function startInlineEdit(payment) {
    setInlineAmountError("");
    setInlineEditingId(payment.id);
    setInlineDraft(createInlineDraft(payment));
  }

  function startInlineCreate(item) {
    setInlineAmountError("");
    setInlineEditingId(item.id);
    setInlineDraft(createInlineDraftFromSource(item, vehicles[0]?.id ?? ""));
  }

  function cancelInlineEdit() {
    setInlineAmountError("");
    setInlineEditingId("");
    setInlineDraft(null);
  }

  async function saveInlinePayment(itemKey, paymentId) {
    if (!inlineDraft) return;

    const amountError = getAmountError(inlineDraft, inlineAmountField.current);
    if (amountError) {
      setInlineAmountError(amountError);
      inlineAmountField.current?.focus();
      return;
    }

    setSavingInlineId(itemKey);
    try {
      if (paymentId) {
        await handleInlineUpdateTripPayment(paymentId, inlineDraft);
      } else {
        await handleCreateInlineTripPayment(inlineDraft);
      }
      cancelInlineEdit();
    } catch {
      // The parent reports the error. Keep the edited values available for retry.
    } finally {
      setSavingInlineId("");
    }
  }

  function applyFilters() {
    setVehicleFilterId(draftVehicleFilterId);
    setSelectedDate(draftSelectedDate);
    setSelectedMonth(draftSelectedMonth);
    setCurrentPage(1);
  }

  function clearFilters() {
    setVehicleFilterId(defaultFilters.vehicleFilterId);
    setDraftVehicleFilterId(defaultFilters.vehicleFilterId);
    setSelectedDate(defaultFilters.selectedDate);
    setSelectedMonth(defaultFilters.selectedMonth);
    setDraftSelectedDate(defaultFilters.selectedDate);
    setDraftSelectedMonth(defaultFilters.selectedMonth);
    setCurrentPage(1);
  }

  function closeManualForm() {
    if (editingTripPaymentId) resetTripPaymentForm();
    setManualAmountError("");
    setManualFormOpen(false);
    manualFormToggle.current?.focus();
  }

  function handleManualAmountChange(event) {
    setManualAmountError("");
    handleTripPaymentFormChange(event);
  }

  function submitManualPayment(event) {
    event.preventDefault();
    const amountError = getAmountError(tripPaymentForm, manualAmountField.current);
    if (amountError) {
      setManualAmountError(amountError);
      manualAmountField.current?.focus();
      return;
    }
    return handleCreateTripPayment(event);
  }

  const manualPaymentForm = showManualForm ? (
      <form onSubmit={submitManualPayment} className="admin-card rounded-[1.25rem] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 ref={manualFormHeading} tabIndex={-1} className="admin-title text-xl font-extrabold text-admin-ink">
              {editingTripPaymentId ? "Sửa phiếu thu" : "Thêm khoản phát sinh"}
            </h3>
            <p className="mt-2 text-sm text-admin-steel">
              Nhập khoản ngoài danh sách chuyến cần thu.
            </p>
          </div>
          <button type="button" onClick={closeManualForm} disabled={savingTripPayment} className="admin-button-ghost shrink-0">
            {editingTripPaymentId ? "Hủy sửa" : "Thu gọn"}
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-sm font-bold text-admin-ink">Xe</span>
            <select
              className="admin-select"
              name="vehicleId"
              value={tripPaymentForm.vehicleId}
              onChange={handleTripPaymentFormChange}
            >
              <option value="">Chọn xe</option>
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2">
            <span className="text-sm font-bold text-admin-ink">Tiêu đề</span>
            <input
              className="admin-field"
              name="title"
              placeholder="Ví dụ: Tiền xe đón khách tại sân bay"
              value={tripPaymentForm.title}
              onChange={handleTripPaymentFormChange}
            />
          </label>

          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-bold text-admin-ink">Tên khách</span>
              <input
                className="admin-field"
                name="customerName"
                placeholder="Tên khách"
                value={tripPaymentForm.customerName}
                onChange={handleTripPaymentFormChange}
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-bold text-admin-ink">Số điện thoại</span>
              <input
                className="admin-field"
                name="phoneNumber"
                placeholder="Số điện thoại"
                value={tripPaymentForm.phoneNumber}
                onChange={handleTripPaymentFormChange}
              />
            </label>
          </div>

          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-bold text-admin-ink">Thời gian đi</span>
              <input
                className="admin-field"
                type="datetime-local"
                name="tripDate"
                value={tripPaymentForm.tripDate}
                onChange={handleTripPaymentFormChange}
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-bold text-admin-ink">Trạng thái thu</span>
              <select
                className="admin-select"
                name="paymentStatus"
                value={tripPaymentForm.paymentStatus}
                onChange={handleManualAmountChange}
              >
                {paymentStatusOptions.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-bold text-admin-ink">Điểm đón</span>
              <input
                className="admin-field"
                name="pickupLocation"
                placeholder="Điểm đón"
                value={tripPaymentForm.pickupLocation}
                onChange={handleTripPaymentFormChange}
              />
            </label>
            <label className="space-y-2">
              <span className="text-sm font-bold text-admin-ink">Điểm trả</span>
              <input
                className="admin-field"
                name="dropoffLocation"
                placeholder="Điểm trả"
                value={tripPaymentForm.dropoffLocation}
                onChange={handleTripPaymentFormChange}
              />
            </label>
          </div>

          <div className="space-y-2">
            <label className="block space-y-2">
              <span className="text-sm font-bold text-admin-ink">Số tiền</span>
              <input
                ref={manualAmountField}
                className="admin-field"
                type="number"
                step="any"
                name="amount"
                aria-required={tripPaymentForm.paymentStatus === "paid"}
                aria-invalid={Boolean(manualAmountError)}
                aria-describedby={manualAmountError ? manualAmountErrorId : undefined}
                placeholder="Ví dụ: 2500000"
                value={tripPaymentForm.amount}
                onChange={handleManualAmountChange}
              />
            </label>
            {manualAmountError ? (
              <p id={manualAmountErrorId} role="alert" className="text-sm font-semibold text-rose-700">
                {manualAmountError}
              </p>
            ) : null}
          </div>

          <label className="space-y-2 sm:col-span-2">
            <span className="text-sm font-bold text-admin-ink">Ghi chú</span>
            <textarea
              className="admin-field admin-textarea"
              name="note"
              placeholder="Nhập ghi chú thu tiền như đã cọc, còn thiếu, thu tại điểm đón..."
              value={tripPaymentForm.note}
              onChange={handleTripPaymentFormChange}
            />
          </label>

          <button className="admin-button-primary justify-center sm:col-span-2 sm:justify-self-start" disabled={savingTripPayment}>
            {savingTripPayment
              ? "Đang lưu..."
              : editingTripPaymentId
                ? "Cập nhật phiếu thu"
                : "Lưu phiếu phát sinh"}
          </button>
        </div>
      </form>
  ) : null;

  return (
    <section className="mt-4 space-y-4">
      <div className="admin-card rounded-[1.25rem] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="admin-title text-xl font-extrabold text-admin-ink">
              {hasFocusedBookings ? "Khoản cần thu của chuyến này" : "Khoản cần thu"}
            </h3>
            <p className="mt-2 text-sm text-admin-steel">
              Phiếu đã thu được chuyển vào Lưu trữ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="admin-pill bg-slate-100 text-slate-700">{visibleItems.length} khoản</span>
            {hasFocusedBookings ? (
              <button type="button" onClick={onClearFocusedBookings} className="admin-button-ghost">
                Xem tất cả khoản cần thu
              </button>
            ) : (
              <button
                ref={manualFormToggle}
                type="button"
                onClick={showManualForm ? closeManualForm : () => setManualFormOpen(true)}
                disabled={savingTripPayment}
                aria-controls={manualFormId}
                aria-expanded={showManualForm}
                className="admin-button-ghost"
              >
                {showManualForm ? "Thu gọn biểu mẫu" : "Thêm khoản phát sinh"}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-[1rem] border border-slate-200 bg-slate-50/80 p-3">
          <div className="grid gap-3 xl:grid-cols-[220px_minmax(0,1fr)_140px_140px] xl:items-end">
            <label className="space-y-2">
              <span className="text-sm font-bold text-admin-ink">Lọc xe</span>
              <select
                className="admin-select w-full"
                value={draftVehicleFilterId}
                onChange={(event) => setDraftVehicleFilterId(event.target.value)}
              >
                <option value="all">Tất cả xe</option>
                <option value="unassigned">Chưa gán xe</option>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid min-w-0 gap-3 md:grid-cols-2">
              <label className="min-w-0 space-y-2">
                <span className="text-sm font-bold text-admin-ink">Ngày đi</span>
                <input
                  className="admin-field"
                  type="date"
                  value={draftSelectedDate}
                  onChange={(event) => {
                    setDraftSelectedDate(event.target.value);
                    if (event.target.value) {
                      setDraftSelectedMonth("");
                    }
                  }}
                />
              </label>

              <label className="min-w-0 space-y-2">
                <span className="text-sm font-bold text-admin-ink">Tháng</span>
                <input
                  className="admin-field"
                  type="month"
                  value={draftSelectedMonth}
                  onChange={(event) => {
                    setDraftSelectedMonth(event.target.value);
                    if (event.target.value) {
                      setDraftSelectedDate("");
                    }
                  }}
                />
              </label>
            </div>

            <button
              type="button"
              onClick={applyFilters}
              className="admin-button-secondary w-full min-w-0 justify-center"
            >
              Lọc
            </button>

            <button
              type="button"
              onClick={clearFilters}
              className="admin-button-secondary w-full min-w-0 justify-center"
            >
              Bỏ lọc
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {paginatedItems.map((item) => {
            const payment = item.payment;
            const note = item.scheduleNote;
            const booking = item.booking;
            const itemInlineKey = payment?.id ?? item.id;
            const isInlineEditing = Boolean(inlineEditingId === itemInlineKey && inlineDraft);
            const sourceBadge = getSourceBadge(item);
            const title =
              (isInlineEditing ? inlineDraft.title : payment?.title) ??
              note?.title ??
              (booking?.customerName ? `Tiền xe - ${booking.customerName}` : "Tiền xe");
            const vehicleName =
              payment?.vehicle?.name ??
              note?.vehicle?.name ??
              booking?.assignedVehicle?.name ??
              "Chưa gán xe";
            const customerName =
              (isInlineEditing ? inlineDraft.customerName : payment?.customerName) ??
              note?.customerName ??
              booking?.customerName ??
              "Chưa ghi tên";
            const phoneNumber =
              (isInlineEditing ? inlineDraft.phoneNumber : payment?.phoneNumber) ??
              note?.phoneNumber ??
              booking?.phoneNumber ??
              "Chưa ghi số điện thoại";
            const pickupLocation =
              (isInlineEditing ? inlineDraft.pickupLocation : payment?.pickupLocation) ??
              note?.pickupLocation ??
              booking?.pickupLocation ??
              "Chưa có điểm đón";
            const dropoffLocation =
              (isInlineEditing ? inlineDraft.dropoffLocation : payment?.dropoffLocation) ??
              note?.dropoffLocation ??
              booking?.dropoffLocation ??
              "Chưa có điểm trả";
            const paymentNote =
              (isInlineEditing ? inlineDraft.note : payment?.note) ?? note?.note ?? booking?.note ?? "";
            const status =
              (isInlineEditing ? inlineDraft.paymentStatus : payment?.paymentStatus) ?? "unpaid";
            const scheduleStatus =
              (isInlineEditing ? inlineDraft.scheduleStatus : note?.status) ??
              (booking?.status === "completed" ? "completed" : booking?.status === "cancelled" ? "cancelled" : null);
            const amount = isInlineEditing ? inlineDraft.amount : payment?.amount;
            const tripDateValue = isInlineEditing ? toIsoVietnamDateTime(inlineDraft.tripDate) : item.tripDate;

            return (
              <div
                key={item.id}
                className="rounded-[1.25rem] border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`admin-pill ${sourceBadge.className}`}>{sourceBadge.label}</span>
                      {isInlineEditing ? (
                        <input
                          className="admin-field min-w-0 flex-1"
                          name="title"
                          value={inlineDraft.title}
                          onChange={handleInlineFieldChange}
                            placeholder="Tiêu đề phiếu tiền xe"
                        />
                      ) : (
                        <p className="text-lg font-extrabold text-admin-ink">{title}</p>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-admin-steel">
                      {vehicleName} - {formatDateTime(tripDateValue)}
                    </p>
                    {getBookingCreatedAt(item) ? (
                      <p className="mt-1 text-xs font-semibold text-slate-500">
                        Ngày đặt xe: {formatDateTime(getBookingCreatedAt(item))}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {scheduleStatus ? (
                      <span className={`admin-pill ${getScheduleStatusClass(scheduleStatus)}`}>
                        {getScheduleStatusLabel(scheduleStatus)}
                      </span>
                    ) : (
                      null
                    )}
                    <span className={`admin-pill ${getPaymentStatusClass(status)}`}>
                      {getPaymentStatusLabel(status)}
                    </span>
                  </div>
                </div>

                {isInlineEditing ? (
                  <>
                    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4 xl:items-stretch">
                      <div className="flex h-full flex-col rounded-[1rem] bg-white px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
                          Khách hàng
                        </p>
                        <div className="mt-3 space-y-3">
                          <input
                            className="admin-field"
                            name="customerName"
                            value={inlineDraft.customerName}
                            onChange={handleInlineFieldChange}
                            placeholder="Tên khách"
                          />
                          <input
                            className="admin-field"
                            name="phoneNumber"
                            value={inlineDraft.phoneNumber}
                            onChange={handleInlineFieldChange}
                            placeholder="Số điện thoại"
                          />
                        </div>
                      </div>

                      <div className="flex h-full flex-col rounded-[1rem] bg-white px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
                          Lộ trình
                        </p>
                        <div className="mt-3 space-y-3">
                          <input
                            className="admin-field"
                            name="pickupLocation"
                            value={inlineDraft.pickupLocation}
                            onChange={handleInlineFieldChange}
                            placeholder="Điểm đón"
                          />
                          <input
                            className="admin-field"
                            name="dropoffLocation"
                            value={inlineDraft.dropoffLocation}
                            onChange={handleInlineFieldChange}
                            placeholder="Điểm trả"
                          />
                        </div>
                      </div>

                      <div className="flex h-full flex-col rounded-[1rem] bg-white px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
                          Thu tiền
                        </p>
                        <div className="mt-3 space-y-3">
                          <input
                            className="admin-field"
                            type="datetime-local"
                            name="tripDate"
                            value={inlineDraft.tripDate}
                            onChange={handleInlineFieldChange}
                          />
                          <input
                            ref={inlineAmountField}
                            className="admin-field"
                            type="number"
                            step="any"
                            name="amount"
                            aria-label="Số tiền"
                            aria-required={inlineDraft.paymentStatus === "paid"}
                            aria-invalid={Boolean(inlineAmountError)}
                            aria-describedby={inlineAmountError ? inlineAmountErrorId : undefined}
                            value={inlineDraft.amount}
                            onChange={handleInlineFieldChange}
                            placeholder="Số tiền"
                          />
                          {inlineAmountError ? (
                            <p id={inlineAmountErrorId} role="alert" className="text-sm font-semibold text-rose-700">
                              {inlineAmountError}
                            </p>
                          ) : null}
                          <select
                            className="admin-select w-full"
                            name="paymentStatus"
                            aria-label="Trạng thái thu"
                            value={inlineDraft.paymentStatus}
                            onChange={handleInlineFieldChange}
                          >
                            {paymentStatusOptions.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {note ? (
                        <div className="flex h-full flex-col rounded-[1rem] bg-white px-4 py-3">
                          <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
                            Trạng thái chuyến
                          </p>
                          <div className="mt-3">
                            <select
                              className="admin-select w-full"
                              name="scheduleStatus"
                              aria-label="Trạng thái chuyến"
                              value={inlineDraft.scheduleStatus}
                              onChange={handleInlineFieldChange}
                            >
                              {scheduleLifecycleOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <textarea
                      className="admin-field admin-textarea mt-4"
                      name="note"
                      value={inlineDraft.note}
                      onChange={handleInlineFieldChange}
                      placeholder="Ghi chú thu tiền"
                    />
                  </>
                ) : (
                  <>
                    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                      <div className="rounded-[1rem] bg-white px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
                          Khách hàng
                        </p>
                        <p className="mt-2 text-sm font-semibold text-admin-ink">{customerName}</p>
                        <p className="mt-1 text-sm text-admin-steel">{phoneNumber}</p>
                      </div>

                      <div className="rounded-[1rem] bg-white px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
                          Lộ trình
                        </p>
                        <p className="mt-2 text-sm font-semibold text-admin-ink">{pickupLocation}</p>
                        <p className="mt-1 text-sm text-admin-steel">{dropoffLocation}</p>
                      </div>

                      <div className="rounded-[1rem] bg-white px-4 py-3">
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-600">
                          Tiền xe
                        </p>
                        <p className="mt-2 text-sm font-semibold text-admin-ink">
                          {formatCurrency(amount)}
                        </p>
                        {note && scheduleStatus ? (
                          <p className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-bold ${getScheduleStatusClass(scheduleStatus)}`}>
                            {getScheduleStatusLabel(scheduleStatus)}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {paymentNote ? (
                      <p className="mt-4 rounded-[1rem] bg-white px-4 py-3 text-sm leading-7 text-admin-steel">
                        {paymentNote}
                      </p>
                    ) : null}
                  </>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {payment ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          isInlineEditing ? saveInlinePayment(payment.id, payment.id) : startInlineEdit(payment)
                        }
                        className="admin-button-secondary"
                        disabled={savingInlineId === payment.id}
                      >
                        {isInlineEditing
                          ? savingInlineId === payment.id
                            ? "Đang lưu..."
                            : "Lưu"
                          : "Sửa phiếu thu"}
                      </button>
                      {isInlineEditing ? (
                        <button
                          type="button"
                          onClick={cancelInlineEdit}
                          className="admin-button-ghost"
                          disabled={savingInlineId === payment.id}
                        >
                          Hủy
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDeleteTripPayment(payment.id)}
                        className="admin-button-danger"
                        disabled={savingInlineId === payment.id}
                      >
                        Xóa
                      </button>
                    </>
                  ) : item.kind === "schedule" && note ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          isInlineEditing ? saveInlinePayment(item.id) : startInlineCreate(item)
                        }
                        className="admin-button-secondary"
                        disabled={savingInlineId === item.id}
                      >
                        {isInlineEditing
                          ? savingInlineId === item.id
                            ? "Đang lưu..."
                            : "Lưu"
                          : "Lập phiếu thu"}
                      </button>
                      {isInlineEditing ? (
                        <button
                          type="button"
                          onClick={cancelInlineEdit}
                          className="admin-button-ghost"
                          disabled={savingInlineId === item.id}
                        >
                          Hủy
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() =>
                          note.bookingRequestId
                            ? handleDeleteBooking(note.bookingRequestId)
                            : handleDeleteScheduleNote(note.id)
                        }
                        className="admin-button-danger"
                      >
                        Xóa
                      </button>
                    </>
                  ) : item.kind === "booking" && booking ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          isInlineEditing ? saveInlinePayment(item.id) : startInlineCreate(item)
                        }
                        className="admin-button-secondary"
                        disabled={savingInlineId === item.id}
                      >
                        {isInlineEditing
                          ? savingInlineId === item.id
                            ? "Đang lưu..."
                            : "Lưu"
                          : "Lập phiếu thu"}
                      </button>
                      {isInlineEditing ? (
                        <button
                          type="button"
                          onClick={cancelInlineEdit}
                          className="admin-button-ghost"
                          disabled={savingInlineId === item.id}
                        >
                          Hủy
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleDeleteBooking(booking.id)}
                        className="admin-button-danger"
                      >
                        Xóa
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })}

          {filteredItems.length ? null : (
            <div className="rounded-[1.5rem] border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-admin-steel">
              Chưa có khoản cần thu trong danh sách này.
            </div>
          )}
        </div>

        <AdminPagination
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          totalItems={visibleItems.length}
          itemLabel="khoản cần thu"
        />
      </div>
      <div id={manualFormId} hidden={!showManualForm}>
        {manualPaymentForm}
      </div>
    </section>
  );
}


