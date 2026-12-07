import { useState } from "react";
import { getVehiclePreviewUrl } from "../utils/vehicleImages";

export default function VehiclePreviewImage({ src, alt, size, ...imageProps }) {
  const [failedPreviewUrl, setFailedPreviewUrl] = useState(null);
  const previewUrl = getVehiclePreviewUrl(src, size);
  const usePreview = previewUrl && previewUrl !== failedPreviewUrl;

  return (
    <img
      {...imageProps}
      src={usePreview ? previewUrl : src}
      alt={alt}
      onError={usePreview ? () => setFailedPreviewUrl(previewUrl) : undefined}
    />
  );
}
