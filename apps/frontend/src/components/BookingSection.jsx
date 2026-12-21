import TurnstileWidget from "./TurnstileWidget";

const vietnamDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

export function getMinimumBookingDate() {
  const { year, month, day } = Object.fromEntries(
    vietnamDateFormatter.formatToParts(new Date()).map(({ type, value }) => [type, value])
  );
  return `${year}-${month}-${day}`;
}

function BookingField({ name, label, error, className = "", children }) {
  const inputId = `booking-${name}`;
  const errorId = `${inputId}-error`;

  return (
    <div className={`min-w-0 space-y-2 ${className}`} data-booking-field>
      <label htmlFor={inputId} className="block text-sm font-bold text-brand-navy">{label}</label>
      {children({
        id: inputId,
        name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined
      })}
      {error ? <p id={errorId} className="text-sm font-semibold text-rose-700">{error}</p> : null}
    </div>
  );
}

export default function BookingSection({
  sectionRef,
  onBookingIntent,
  hotline,
  formData,
  fieldErrors = {},
  vehicles = [],
  noteMaxLength = 2000,
  submitState,
  captchaState,
  turnstileState,
  handleTurnstileTokenChange,
  handleTurnstileError,
  handleCaptchaRetry,
  handleChange,
  handleSubmit
}) {
  const isBackgroundVerificationPreparing =
    !captchaState.initialized ||
    captchaState.loading ||
    !captchaState.token ||
    !captchaState.proofNonce;
  const isWaitingForTurnstile = turnstileState.enabled && !turnstileState.token;
  const verificationError =
    (isWaitingForTurnstile && turnstileState.error) ||
    (!captchaState.loading && captchaState.proofError);
  const isSubmitDisabled =
    submitState.loading || isBackgroundVerificationPreparing || isWaitingForTurnstile;
  const minimumTripDate = getMinimumBookingDate();
  const passengers = Number(formData.passengerCount);
  const requested = vehicles.find((vehicle) => vehicle.slug === formData.vehicleSlug);
  const overCapacity = Number.isInteger(passengers) && passengers <= 200 &&
    requested?.seatCount > 0 && passengers > requested.seatCount;
  const suggestion = overCapacity
    ? vehicles.filter((vehicle) => vehicle.seatCount >= passengers)
      .sort((a, b) => a.seatCount - b.seatCount)[0]
    : null;

  let submitLabel = "Gửi lịch xe";

  if (submitState.loading) {
    submitLabel = "Đang gửi...";
  } else if (captchaState.initialized && isBackgroundVerificationPreparing) {
    submitLabel = "Đang chuẩn bị...";
  }

  return (
    <section ref={sectionRef} id="booking" className="site-shell mx-auto px-4 py-10 sm:px-6 sm:py-12">
      <div className="grid gap-4 md:gap-5 lg:grid-cols-[0.76fr_1.24fr] lg:gap-6">
        <div className="rounded-[2rem] border border-[#e4d5bb] bg-[#fffaf2] p-5 shadow-[0_20px_60px_rgba(20,35,60,0.06)] sm:p-6 lg:p-7">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-brand-amber">
            Đặt lịch xe
          </p>
          <h2 className="display-serif mt-2 text-3xl leading-tight text-brand-navy sm:text-4xl">
            Gửi thông tin chuyến đi, nhà xe gọi lại để chốt lịch
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
            Phần này chỉ cần nhập lịch trình chính. Các chi tiết như loại xe, giờ đón và chi phí sẽ
            được xác nhận lại qua điện thoại để tránh sai thông tin.
          </p>

          <div className="mt-5 space-y-2.5">
            {[
              "Nhập ngày đi, số khách và tuyến đường.",
              "Nhà xe kiểm tra xe phù hợp với lịch thực tế.",
              "Gọi lại để chốt giờ đón, xe và chi phí."
            ].map((item, index) => (
              <div
                key={item}
                className="flex gap-3 rounded-[1.25rem] border border-[#eadcc4] bg-white/80 p-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#14233c] text-sm font-black text-white">
                  {index + 1}
                </span>
                <p className="text-sm font-semibold leading-5 text-slate-700">{item}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-[1.5rem] bg-[#14233c] p-4 text-white">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#d3b277]">
              Cần gấp?
            </p>
            <a href={`tel:${hotline ?? "0979860498"}`} className="mt-2 block text-2xl font-black">
              {hotline ?? "0979 860 498"}
            </a>
          </div>
        </div>

        <form
          id="booking-form"
          aria-label="Đặt lịch xe"
          noValidate
          onSubmit={handleSubmit}
          onFocusCapture={onBookingIntent}
          onPointerDown={onBookingIntent}
          className="grid grid-cols-[minmax(0,1fr)] gap-3.5 rounded-[2rem] border border-[#e4d5bb] bg-white/95 p-4 shadow-[0_24px_70px_rgba(20,35,60,0.08)] sm:p-5 lg:p-6 md:grid-cols-2"
        >
          <BookingField name="customerName" label="Họ và tên" error={fieldErrors.customerName}>
            {(inputProps) => (
              <input
                {...inputProps}
                className="field"
                autoComplete="name"
                placeholder="Nguyễn Văn A"
                value={formData.customerName}
                onChange={handleChange}
                maxLength={100}
                required
              />
            )}
          </BookingField>
          <BookingField name="phoneNumber" label="Số điện thoại" error={fieldErrors.phoneNumber}>
            {(inputProps) => (
              <input
                {...inputProps}
                className="field"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="09xx xxx xxx"
                value={formData.phoneNumber}
                onChange={handleChange}
                maxLength={20}
                required
              />
            )}
          </BookingField>
          <BookingField name="tripDate" label="Ngày đi" error={fieldErrors.tripDate}>
            {(inputProps) => (
              <input
                {...inputProps}
                className="field field-date"
                type="date"
                min={minimumTripDate}
                value={formData.tripDate}
                onChange={handleChange}
                required
              />
            )}
          </BookingField>
          <BookingField name="passengerCount" label="Số người" error={fieldErrors.passengerCount}>
            {(inputProps) => (
              <input
                {...inputProps}
                className="field"
                type="number"
                inputMode="numeric"
                min="1"
                max="200"
                placeholder="Ví dụ: 12"
                value={formData.passengerCount}
                onChange={handleChange}
                required
              />
            )}
          </BookingField>
          <BookingField name="pickupLocation" label="Điểm đón" error={fieldErrors.pickupLocation}>
            {(inputProps) => (
              <input
                {...inputProps}
                className="field"
                placeholder="Thanh Hóa, Sầm Sơn..."
                value={formData.pickupLocation}
                onChange={handleChange}
                maxLength={200}
                required
              />
            )}
          </BookingField>
          <BookingField name="dropoffLocation" label="Điểm đến" error={fieldErrors.dropoffLocation}>
            {(inputProps) => (
              <input
                {...inputProps}
                className="field"
                placeholder="Ninh Bình, Hà Nội..."
                value={formData.dropoffLocation}
                onChange={handleChange}
                maxLength={200}
                required
              />
            )}
          </BookingField>
          <label className="min-w-0 space-y-1.5 md:col-span-2">
            <span className="text-sm font-bold text-brand-navy">Mẫu xe mong muốn</span>
            <span className="booking-vehicle-select relative block">
              <select
                className="field booking-vehicle-select-input cursor-pointer"
                name="vehicleSlug"
                aria-describedby={overCapacity ? "vehicle-capacity-hint" : undefined}
                value={formData.vehicleSlug ?? ""}
                onChange={handleChange}
              >
                <option value="">Chưa chọn mẫu xe</option>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.slug} value={vehicle.slug}>{vehicle.name}</option>
                ))}
              </select>
              <svg
                aria-hidden="true"
                className="booking-vehicle-select-chevron pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                viewBox="0 0 20 20"
                fill="none"
              >
                <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </label>
          {overCapacity ? (
            <p id="vehicle-capacity-hint" role="status" className="text-sm leading-5 text-slate-700 md:col-span-2">
              Đoàn {passengers} người vượt số chỗ của {requested.name} ({requested.seatCount} chỗ).{" "}
              {suggestion
                ? `Bạn có thể tham khảo ${suggestion.name} (${suggestion.seatCount} chỗ).`
                : "Nhà xe có thể tư vấn phương án ghép nhiều xe cho đoàn."}
            </p>
          ) : null}
          <BookingField name="note" label="Ghi chú" error={fieldErrors.note} className="md:col-span-2">
            {(inputProps) => (
              <textarea
                {...inputProps}
                className="field min-h-24 sm:min-h-28"
                placeholder="Thời gian đón, lịch trình hoặc yêu cầu riêng..."
                value={formData.note}
                onChange={handleChange}
                maxLength={noteMaxLength}
              />
            )}
          </BookingField>
          <input
            type="text"
            name="website"
            value={formData.website}
            onChange={handleChange}
            className="hidden"
            tabIndex="-1"
            autoComplete="off"
            maxLength={200}
            aria-hidden="true"
          />
          {turnstileState.enabled ? (
            <div className="turnstile-frame rounded-[1.35rem] border border-[#dae4f2] bg-[#f8fbff] px-4 py-3 md:col-span-2">
              <TurnstileWidget
                siteKey={turnstileState.siteKey}
                resetKey={turnstileState.resetKey}
                onTokenChange={handleTurnstileTokenChange}
                onError={handleTurnstileError}
              />
            </div>
          ) : null}
          {verificationError ? (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 md:col-span-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>{verificationError}</span>
              <button
                type="button"
                onClick={handleCaptchaRetry}
                className="shrink-0 rounded-full border border-amber-700/30 bg-white px-4 py-2 font-bold text-amber-900 transition hover:border-brand-navy hover:text-brand-navy"
              >
                Thử xác thực lại
              </button>
            </div>
          ) : null}
          <button
            type="submit"
            className="rounded-2xl bg-[#9a5c00] px-6 py-4 font-bold text-white transition hover:bg-brand-navy md:col-span-2"
            disabled={isSubmitDisabled}
          >
            {submitLabel}
          </button>
          {submitState.message ? (
            <p
              role="status"
              aria-live="polite"
              className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 md:col-span-2"
            >
              {submitState.message}
            </p>
          ) : null}
          {submitState.error ? (
            <p
              role="alert"
              className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700 md:col-span-2"
            >
              {submitState.error}
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}
