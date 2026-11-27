import { useState } from "react";

const managedVehicleImage = /^\/(?:image|uploads)\/vehicles\/([a-z0-9_-]+\.(?:jpe?g|png|webp))$/i;

export default function VehiclePreviewImage({ src, alt, size, ...imageProps }) {
  const [failedPreviewUrl, setFailedPreviewUrl] = useState(null);
  const filename = managedVehicleImage.exec(src)?.[1];
  const previewUrl = filename ? `/image/vehicles/previews-v1/${size}/${filename}.webp` : null;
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
