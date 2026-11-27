import { useState } from "react";
import { createPortal } from "react-dom";
import AdaptiveVehicleImage from "./AdaptiveVehicleImage";
import VehicleGalleryLightbox from "./VehicleGalleryLightbox";
import VehiclePreviewImage from "./VehiclePreviewImage";

export default function VehiclePhotoGallery({
  vehicleName = "Xe dịch vụ",
  gallery,
  selectedImageUrl,
  onSelectImage
}) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const currentIndex = Math.max(0, gallery.findIndex((image) => image.imageUrl === selectedImageUrl));
  const currentImage = gallery[currentIndex];
  const imageUrl = currentImage?.fullUrl ?? "/assets/xecountybonghoi.jpg";

  function selectImage(index) {
    const image = gallery[index];
    if (image) onSelectImage(image.imageUrl);
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button
        type="button"
        onClick={() => setIsLightboxOpen(true)}
        disabled={!gallery.length}
        aria-label={`Xem bộ ảnh ${vehicleName}`}
        className="vehicle-stage vehicle-stage-preview w-full flex-1 overflow-hidden rounded-2xl text-left enabled:cursor-zoom-in disabled:pointer-events-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-amber"
      >
        <AdaptiveVehicleImage
          key={imageUrl}
          src={imageUrl}
          alt={currentImage?.altText || vehicleName}
          loading="lazy"
          decoding="async"
        />
        {gallery.length ? (
          <span className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 rounded-full border border-white/20 bg-slate-950/75 px-2.5 py-1.5 text-xs font-bold text-white backdrop-blur">
            {currentIndex + 1} / {gallery.length}
          </span>
        ) : null}
      </button>

      {gallery.length ? (
        <div
          role="group"
          aria-label="Ảnh xem trước"
          className="flex min-w-0 snap-x snap-proximity gap-1.5 overflow-x-auto p-1 [scrollbar-width:thin]"
        >
          {gallery.map((image, index) => (
            <button
              key={image.id ?? image.imageUrl}
              type="button"
              onClick={() => selectImage(index)}
              aria-label={`Chọn ảnh ${index + 1}: ${image.altText || vehicleName}`}
              aria-pressed={index === currentIndex}
              className={`shrink-0 cursor-pointer snap-start overflow-hidden rounded-xl border-2 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-amber ${
                index === currentIndex
                  ? "border-brand-amber"
                  : "border-transparent hover:border-brand-navy/20"
              }`}
            >
              <div className="vehicle-thumb-stage h-11 w-16 sm:h-12 sm:w-[4.5rem]">
                <VehiclePreviewImage
                  src={image.fullUrl}
                  alt={image.altText || vehicleName}
                  size={240}
                  loading="lazy"
                  decoding="async"
                  className="vehicle-thumb-image"
                />
              </div>
            </button>
          ))}
        </div>
      ) : null}

      {isLightboxOpen && gallery.length
        ? createPortal(
            <VehicleGalleryLightbox
              gallery={gallery}
              title={vehicleName}
              currentIndex={currentIndex}
              onClose={() => setIsLightboxOpen(false)}
              onPrev={() => selectImage((currentIndex - 1 + gallery.length) % gallery.length)}
              onNext={() => selectImage((currentIndex + 1) % gallery.length)}
              onSelect={selectImage}
            />,
            document.getElementById("root") ?? document.body
          )
        : null}
    </div>
  );
}
