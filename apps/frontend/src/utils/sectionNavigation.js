export const SECTION_NAVIGATION_EVENT = "dinhdung:section-navigation";

export const SHOWCASE_HASH = "#showcase-xe";

export function isVehicleBookingDestination({ pathname, hash, search }) {
  return pathname === "/" && hash === "#booking" && Boolean(new URLSearchParams(search).get("xe"));
}

export function isMobileBookingDestination({ pathname, hash }) {
  return pathname === "/" &&
    hash === "#booking" &&
    window.matchMedia?.("(max-width: 1023px)")?.matches === true;
}

export function getShowcaseVehicleSlug({ pathname, hash, search }) {
  if (pathname !== "/" || hash !== SHOWCASE_HASH) return null;
  return new URLSearchParams(search).get("xem-xe") || null;
}
