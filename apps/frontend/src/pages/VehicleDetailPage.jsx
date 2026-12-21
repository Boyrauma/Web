import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import SiteFooter from "../components/SiteFooter";
import SiteHeader from "../components/SiteHeader";
import StickyContactBar from "../components/StickyContactBar";
import VehicleDetailContent from "../components/VehicleDetailContent";
import { fetchSiteSettings, fetchVehicleBySlug, resolveAssetUrl } from "../services/api";
import { applyDocumentBranding } from "../utils/branding";
import { applySeo, buildVehicleSchema, resolveCanonicalUrl } from "../utils/seo";
import { SHOWCASE_HASH } from "../utils/sectionNavigation";
import { describeVehicleImage } from "../utils/vehicleImages";

function buildVehicleSeoDescription(vehicle, siteName) {
  const summary = String(vehicle?.shortDescription || vehicle?.description || "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.!?]+$/, "");
  const opening = `Thuê ${vehicle.name} ${vehicle.seatCount} chỗ tại Thanh Hóa.`;
  const detail = summary ? ` ${summary}.` : "";
  const description = `${opening}${detail} Xem ảnh thực tế và liên hệ ${siteName} để kiểm tra lịch, nhận tư vấn nhanh.`;

  if (description.length <= 160) {
    return description;
  }

  const shortened = description.slice(0, 159);
  const lastSpace = shortened.lastIndexOf(" ");

  return `${shortened.slice(0, Math.max(lastSpace, 142)).trim()}…`;
}

export default function VehicleDetailPage() {
  const { slug } = useParams();
  const showcaseHref = `/?xem-xe=${encodeURIComponent(slug)}${SHOWCASE_HASH}`;
  const [siteSettings, setSiteSettings] = useState([]);
  const [vehicle, setVehicle] = useState(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState("");
  const [state, setState] = useState({ loading: true, error: "", notFound: false });

  useEffect(() => {
    let ignore = false;

    setVehicle(null);
    setSelectedImageUrl("");
    setState({ loading: true, error: "", notFound: false });

    async function loadVehicle() {
      try {
        const vehicleData = await fetchVehicleBySlug(slug);

        if (!ignore) {
          setVehicle(vehicleData);
          setSelectedImageUrl(vehicleData.images?.[0]?.imageUrl ?? "");
          setState({ loading: false, error: "", notFound: false });
        }
      } catch (error) {
        if (!ignore) {
          const notFound = error?.statusCode === 404;
          setState({
            loading: false,
            error: notFound ? "" : error?.message || "Không thể tải chi tiết xe.",
            notFound
          });
        }
      }
    }

    void fetchSiteSettings().then((settingsData) => {
      if (!ignore) setSiteSettings(settingsData);
    }).catch(() => {
      // Keep the default branding and contact information.
    });
    void loadVehicle();

    return () => {
      ignore = true;
    };
  }, [slug]);

  const settingsMap = Object.fromEntries(siteSettings.map((item) => [item.key, item.value]));
  const siteLogoUrl = settingsMap.logo_url ? resolveAssetUrl(settingsMap.logo_url) : "";
  const gallery = (vehicle?.images ?? []).map((image) => ({
    ...image,
    altText: describeVehicleImage(image, vehicle.name),
    fullUrl: resolveAssetUrl(image.imageUrl)
  }));
  const selectedImageIndex = Math.max(
    0,
    gallery.findIndex((image) => image.imageUrl === selectedImageUrl)
  );
  const currentImage = gallery[selectedImageIndex]?.fullUrl ?? "/assets/xecountybonghoi.jpg";
  const bookingHref = vehicle?.slug
    ? `/?xe=${encodeURIComponent(vehicle.slug)}#booking`
    : "/#booking";

  useEffect(() => {
    applyDocumentBranding({
      faviconUrl: settingsMap.favicon_url
    });
  }, [settingsMap.favicon_url]);

  useEffect(() => {
    if (state.loading) {
      return;
    }

    const siteName = settingsMap.site_name ?? "Nhà xe Định Dung";
    const title = state.notFound
      ? `Không tìm thấy xe | ${siteName}`
      : vehicle?.name
      ? `${vehicle.name} ${vehicle.seatCount} chỗ | ${siteName}`
      : settingsMap.browser_title ?? `${siteName} | Chi tiết xe`;
    const description = state.notFound
      ? "Dòng xe này không còn hiển thị. Hãy xem lại đội xe đang phục vụ của Nhà xe Định Dung."
      : vehicle
      ? buildVehicleSeoDescription(vehicle, siteName)
      : `Chi tiết đội xe tại ${siteName}. Xem hình ảnh, số chỗ và liên hệ đặt xe nhanh.`;
    const canonicalPath = vehicle?.slug ? `/xe/${vehicle.slug}` : `/xe/${slug}`;
    const schema = vehicle
      ? buildVehicleSchema({
          vehicle,
          siteName,
          canonicalUrl: resolveCanonicalUrl(canonicalPath),
          hotline: settingsMap.hotline,
          address: settingsMap.address,
          images: gallery.map((item) => item.fullUrl)
        })
      : null;

    applySeo({
      title,
      description,
      canonicalPath,
      image: currentImage,
      type: "website",
      siteName,
      robots: state.notFound ? "noindex,follow" : "index,follow",
      keywords: vehicle?.category?.name
        ? `${vehicle.name}, ${vehicle.category.name}, thuê xe ${vehicle.name}, nhà xe Thanh Hóa`
        : undefined,
      schema
    });
  }, [
    currentImage,
    gallery,
    settingsMap.address,
    settingsMap.browser_title,
    settingsMap.hotline,
    settingsMap.site_name,
    slug,
    state.loading,
    state.notFound,
    vehicle
  ]);

  return (
    <div className="min-h-screen bg-transparent text-slate-900">
      <SiteHeader
        siteName={settingsMap.site_name}
        siteTagline={settingsMap.site_tagline}
        hotline={settingsMap.hotline}
        logoUrl={siteLogoUrl}
        bookingHref={bookingHref}
      />
      <main id="main-content" tabIndex="-1" className="site-shell mx-auto px-4 py-16 sm:px-6">
        <Link
          to={showcaseHref}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm text-sm font-bold uppercase tracking-[0.16em] text-brand-amber transition-colors hover:text-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-amber"
        >
          <span aria-hidden="true" className="text-lg leading-none">←</span>
          <span className="underline decoration-2 underline-offset-[6px]">Quay lại trang trước</span>
        </Link>

        {state.loading ? <p className="mt-6 text-slate-500">Đang tải dữ liệu xe...</p> : null}
        {state.error ? (
          <div className="mt-6 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {state.error}
          </div>
        ) : null}
        {state.notFound ? (
          <section className="mt-8 rounded-[2rem] border border-[#e4d5bb] bg-white/92 p-8 text-center shadow-[0_24px_70px_rgba(20,35,60,0.08)] sm:p-12">
            <p className="text-sm font-bold uppercase tracking-[0.24em] text-brand-amber">
              Không tìm thấy xe
            </p>
            <h1 className="mt-3 text-3xl font-extrabold text-brand-navy">
              Dòng xe này hiện không còn hiển thị
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-slate-600">
              Hãy quay lại đội xe để xem các dòng xe đang phục vụ và gửi nhu cầu để nhà xe tư vấn.
            </p>
            <Link
              to="/#doi-xe"
              className="mt-7 inline-flex rounded-full bg-[#14233c] px-6 py-3 font-bold text-white transition hover:bg-[#9a5c00]"
            >
              Xem đội xe
            </Link>
          </section>
        ) : null}

        {vehicle ? (
          <VehicleDetailContent
            vehicle={vehicle}
            gallery={gallery}
            selectedImageUrl={selectedImageUrl}
            onSelectImage={setSelectedImageUrl}
            hotline={settingsMap.hotline}
            bookingHref={bookingHref}
          />
        ) : null}
      </main>
      <SiteFooter
        siteName={settingsMap.site_name}
        footerText={settingsMap.footer_text}
        hotline={settingsMap.hotline}
        address={settingsMap.address}
        groupLink={settingsMap.group_link}
        logoUrl={siteLogoUrl}
      />
      <StickyContactBar
        hotline={settingsMap.hotline}
        groupLink={settingsMap.group_link}
        bookingHref={bookingHref}
      />
    </div>
  );
}
