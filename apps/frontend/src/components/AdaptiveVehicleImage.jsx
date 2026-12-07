import { useState, useSyncExternalStore } from "react";
import { getVehiclePreviewUrl } from "../utils/vehicleImages";

const mobileStageQuery = "(max-width: 767px)";

function subscribeToStageWidth(onChange) {
  const media = window.matchMedia?.(mobileStageQuery);
  if (!media) return () => {};

  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }

  media.addListener?.(onChange);
  return () => media.removeListener?.(onChange);
}

function isMobileStage() {
  return window.matchMedia?.(mobileStageQuery)?.matches === true;
}

function isServerMobileStage() {
  return false;
}

export default function AdaptiveVehicleImage({
  src,
  alt,
  className = "",
  loading,
  decoding
}) {
  const [isPortrait, setIsPortrait] = useState(false);
  const [failedPreviewUrl, setFailedPreviewUrl] = useState(null);
  const isMobile = useSyncExternalStore(subscribeToStageWidth, isMobileStage, isServerMobileStage);
  const previewUrl = isMobile ? getVehiclePreviewUrl(src, 640) : null;
  const usePreview = previewUrl && previewUrl !== failedPreviewUrl;
  const imageUrl = usePreview ? previewUrl : src;

  function handleLoad(event) {
    const image = event.currentTarget;
    setIsPortrait(image.naturalHeight > image.naturalWidth);
  }

  return (
    <>
      {isPortrait ? (
        <img
          src={imageUrl}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="vehicle-stage-image-backdrop"
        />
      ) : null}
      <img
        src={imageUrl}
        alt={alt}
        loading={loading}
        decoding={decoding}
        onLoad={handleLoad}
        onError={usePreview ? () => setFailedPreviewUrl(previewUrl) : undefined}
        className={`vehicle-stage-image ${
          isPortrait ? "vehicle-stage-image-portrait" : ""
        } ${className}`.trim()}
      />
    </>
  );
}
