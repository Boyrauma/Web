import { Link } from "react-router-dom";
import VehicleDetailContent from "./VehicleDetailContent";
import { SECTION_NAVIGATION_EVENT } from "../utils/sectionNavigation";

const previewId = "showcase-vehicle-preview";

export default function VehicleShowcaseSection({
  flattenedVehicles,
  setSelectedVehicleSlug,
  selectedVehicle,
  selectedVehicleGallery,
  selectedImageUrl,
  setSelectedImageUrl,
  panelRef,
  hotline
}) {
  const bookingHref = selectedVehicle ? `/?xe=${encodeURIComponent(selectedVehicle.slug)}#booking` : "/#booking";

  function selectVehicle(slug) {
    setSelectedVehicleSlug(slug);
    if (window.matchMedia?.("(max-width: 1023px)").matches) {
      window.dispatchEvent(
        new window.CustomEvent(SECTION_NAVIGATION_EVENT, { detail: { hash: `#${previewId}` } })
      );
    }
  }

  return (
    <section id="showcase-xe" className="site-shell mx-auto px-4 py-7 sm:px-6">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(14rem,0.55fr)_minmax(0,1.45fr)] lg:gap-7 xl:items-stretch">
        <div className="flex min-w-0 flex-col gap-3">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-brand-amber">
            Chi tiết xe
          </p>
          <h2 className="display-serif text-3xl leading-tight text-brand-navy">
            Chọn xe phù hợp cho hành trình của bạn
          </h2>
          {flattenedVehicles.length ? (
            <div className="grid grid-cols-1 gap-2 xl:auto-rows-fr xl:grow">
              {flattenedVehicles.map((vehicle) => {
                const selected = selectedVehicle?.slug === vehicle.slug;

                return (
                  <div
                    key={vehicle.id}
                    className={`flex min-w-0 items-stretch rounded-2xl border transition-colors ${
                      selected
                        ? "border-brand-amber bg-brand-navy text-white"
                        : "border-slate-200 bg-white text-brand-navy hover:border-brand-amber"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectVehicle(vehicle.slug)}
                      aria-pressed={selected}
                      aria-controls={previewId}
                      className="min-w-0 flex-1 cursor-pointer rounded-l-2xl px-4 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-amber"
                    >
                      <p className="break-words font-bold">{vehicle.name}</p>
                      <p className={`mt-1 break-words text-sm ${selected ? "text-slate-200" : "text-slate-600"}`}>
                        {vehicle.categoryName ? `${vehicle.categoryName} · ` : ""}
                        {vehicle.seatCount} chỗ
                      </p>
                    </button>
                    <Link
                      to={`/xe/${encodeURIComponent(vehicle.slug)}`}
                      aria-label={`Trang xe ${vehicle.name}`}
                      className={`inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-r-2xl border-l px-2.5 text-xs font-semibold hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-amber ${
                        selected ? "border-white/20 text-slate-100" : "border-slate-200 text-brand-navy"
                      }`}
                    >
                      Trang xe
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-600">
              Chưa có dữ liệu xe từ hệ thống.
            </div>
          )}
        </div>

        {selectedVehicle ? (
          <article
            ref={panelRef}
            id={previewId}
            aria-label={selectedVehicle.name}
            tabIndex={-1}
            className="min-w-0 rounded-[2rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-amber xl:grid"
          >
            <VehicleDetailContent
              vehicle={selectedVehicle}
              gallery={selectedVehicleGallery}
              selectedImageUrl={selectedImageUrl}
              onSelectImage={setSelectedImageUrl}
              hotline={hotline}
              bookingHref={bookingHref}
              embedded
            />
          </article>
        ) : null}
      </div>
    </section>
  );
}
