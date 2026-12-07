import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import BookingSection, { getMinimumBookingDate } from "../components/BookingSection";
import FleetSection from "../components/FleetSection";
import HeroSection from "../components/HeroSection";
import ProcessSection from "../components/ProcessSection";
import ServicesSection from "../components/ServicesSection";
import SiteFooter from "../components/SiteFooter";
import SiteHeader from "../components/SiteHeader";
import StickyContactBar from "../components/StickyContactBar";
import VehicleGalleryLightbox from "../components/VehicleGalleryLightbox";
import VehicleShowcaseSection from "../components/VehicleShowcaseSection";
import { applyDocumentBranding } from "../utils/branding";
import {
  getShowcaseVehicleSlug,
  isMobileBookingDestination,
  isVehicleBookingDestination,
  SECTION_NAVIGATION_EVENT
} from "../utils/sectionNavigation";
import { applySeo, buildLocalBusinessSchema, resolveCanonicalUrl } from "../utils/seo";
import {
  createBookingRequest,
  fetchBookingCaptcha,
  fetchServices,
  fetchSiteSettings,
  fetchVehicleCategories,
  resolveAssetUrl
} from "../services/api";

function createBookingSubmissionId() {
  const browserCrypto = window.crypto;
  if (typeof browserCrypto?.randomUUID === "function") return browserCrypto.randomUUID();
  if (typeof browserCrypto?.getRandomValues !== "function") return undefined;

  const bytes = browserCrypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function sha256Hex(input) {
  if (!window.crypto?.subtle) {
    throw new Error("Trình duyệt không hỗ trợ xác thực nâng cao.");
  }

  const buffer = await window.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input)
  );
  return Array.from(new Uint8Array(buffer), (value) => value.toString(16).padStart(2, "0")).join("");
}

function deriveCaptchaAnswer(captcha) {
  const encodedPayload = captcha?.token?.split(".")?.[0];

  if (!encodedPayload) {
    return "";
  }

  try {
    const normalized = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
    const padding = "=".repeat((4 - (normalized.length % 4)) % 4);
    const payload = JSON.parse(window.atob(`${normalized}${padding}`));
    const left = Number(payload?.left);
    const right = Number(payload?.right);

    if (!Number.isInteger(left) || !Number.isInteger(right)) {
      return "";
    }

    return String(left + right);
  } catch {
    return "";
  }
}

async function solveProofOfWork({ challenge, difficulty }) {
  const prefix = "0".repeat(Math.max(1, difficulty));

  for (let nonce = 0; nonce < 200000; nonce += 1) {
    const hash = await sha256Hex(`${challenge}:${nonce}`);

    if (hash.startsWith(prefix)) {
      return String(nonce);
    }
  }

  throw new Error("Không thể hoàn tất xác thực nâng cao. Vui lòng tải lại captcha.");
}

function buildTurnstileState(captcha, resetKey) {
  const enabled = Boolean(captcha?.turnstile?.enabled && captcha?.turnstile?.siteKey);

  return {
    enabled,
    siteKey: enabled ? captcha.turnstile.siteKey : "",
    token: "",
    error: "",
    resetKey: resetKey + 1
  };
}

function buildFallbackTurnstileState(resetKey) {
  return {
    enabled: false,
    siteKey: "",
    token: "",
    error: "",
    resetKey: resetKey + 1
  };
}

const SHOWCASE_PRIORITY_SLUGS = ["vinfat-lux-a2-0", "santafe"];
const BOOKING_NOTE_MAX_LENGTH = 2000;

export function orderShowcaseVehicles(vehicles) {
  const prioritizedVehicles = SHOWCASE_PRIORITY_SLUGS.flatMap((slug) => {
    const vehicle = vehicles.find((item) => item.slug === slug);
    return vehicle ? [vehicle] : [];
  });
  const remainingVehicles = vehicles.filter(
    (vehicle) => !SHOWCASE_PRIORITY_SLUGS.includes(vehicle.slug)
  );
  const universeIndex = remainingVehicles.findIndex(
    (vehicle) => vehicle.slug === "huyndai-universe"
  );
  const evergreenIndex = remainingVehicles.findIndex(
    (vehicle) => vehicle.slug === "thaco-evergreen"
  );

  if (universeIndex !== -1 && evergreenIndex > universeIndex) {
    [remainingVehicles[universeIndex], remainingVehicles[evergreenIndex]] = [
      remainingVehicles[evergreenIndex],
      remainingVehicles[universeIndex]
    ];
  }

  return [...prioritizedVehicles, ...remainingVehicles];
}

export default function HomePage() {
  const location = useLocation();
  const { search } = location;
  const showcaseVehicleSlug = getShowcaseVehicleSlug(location);
  const isBookingDestination = isVehicleBookingDestination(location);
  const isMobileBooking = isMobileBookingDestination(location);
  const bookingVehicleSlug = new URLSearchParams(search).get("xe");
  const explicitBookingKey =
    isBookingDestination && location.state?.prefillBookingVehicle ? location.key : null;
  const previousBookingVehicleSlug = useRef(bookingVehicleSlug);
  const bookingHref = `/${search}#booking`;
  const bookingSectionRef = useRef(null);
  const showcasePanelRef = useRef(null);
  const bookingSubmissionRef = useRef(null);
  const bookingInFlightRef = useRef(false);
  const [siteSettings, setSiteSettings] = useState([]);
  const [services, setServices] = useState([]);
  const [vehicleCategories, setVehicleCategories] = useState([]);
  const [selectedVehicleSlug, setSelectedVehicleSlug] = useState(null);
  const [selectedImageUrl, setSelectedImageUrl] = useState("");
  const [fleetGalleryState, setFleetGalleryState] = useState({
    open: false,
    title: "",
    images: [],
    currentIndex: 0
  });
  const [pageState, setPageState] = useState({ loading: true, servicesError: "", fleetError: "" });
  const [formData, setFormData] = useState({
    customerName: "",
    phoneNumber: "",
    tripDate: "",
    passengerCount: "",
    pickupLocation: "",
    dropoffLocation: "",
    vehicleSlug: bookingVehicleSlug ?? "",
    note: "",
    captchaAnswer: "",
    website: ""
  });
  const [submitState, setSubmitState] = useState({ loading: false, message: "", error: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [shouldPrepareBooking, setShouldPrepareBooking] = useState(false);
  const [captchaState, setCaptchaState] = useState({
    initialized: false,
    loading: false,
    prompt: "",
    token: "",
    proofChallenge: "",
    proofDifficulty: 0,
    proofNonce: "",
    proofLoading: false,
    proofReady: false,
    proofError: ""
  });
  const [turnstileState, setTurnstileState] = useState({
    enabled: false,
    siteKey: "",
    token: "",
    error: "",
    resetKey: 0
  });

  useEffect(() => {
    const previousSlug = previousBookingVehicleSlug.current;
    previousBookingVehicleSlug.current = bookingVehicleSlug;
    if (!bookingVehicleSlug || (bookingVehicleSlug === previousSlug && !explicitBookingKey)) return;

    setFormData((current) => current.vehicleSlug === bookingVehicleSlug
      ? current
      : { ...current, vehicleSlug: bookingVehicleSlug });
  }, [bookingVehicleSlug, explicitBookingKey]);

  useEffect(() => {
    let ignore = false;

    const settingsRequest = fetchSiteSettings().then((settingsData) => {
      if (!ignore) setSiteSettings(settingsData);
    });
    const servicesRequest = fetchServices().then(
      (servicesData) => {
        if (!ignore) setServices(servicesData);
      },
      (error) => {
        if (ignore) return;
        setPageState((current) => ({
          ...current,
          servicesError: error?.message || "Không thể tải dịch vụ."
        }));
      }
    );
    const fleetRequest = fetchVehicleCategories().then(
      (categoriesData) => {
        if (!ignore) setVehicleCategories(categoriesData);
      },
      () => {
        if (ignore) return;
        setPageState((current) => ({
          ...current,
          fleetError: "Không thể tải danh sách xe lúc này."
        }));
      }
    );

    // Deep links scroll after all sections have settled, even if some use fallback content.
    void Promise.allSettled([settingsRequest, servicesRequest, fleetRequest]).then(() => {
      if (!ignore) setPageState((current) => ({ ...current, loading: false }));
    });

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    const isBookingLink = isBookingDestination || isMobileBooking;
    if (pageState.loading || (!isBookingLink && !showcaseVehicleSlug)) return;

    const frameId = window.requestAnimationFrame(() => {
      if (window.location.hash !== location.hash) return;

      if (isMobileBooking) {
        window.dispatchEvent(new window.CustomEvent(SECTION_NAVIGATION_EVENT, { detail: { hash: location.hash } }));
        return;
      }

      const target = isBookingLink
        ? bookingSectionRef.current
        : showcasePanelRef.current ?? document.getElementById("showcase-xe");
      if (!target) return;

      const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
      if (!isBookingLink && target === showcasePanelRef.current) {
        target.focus({ preventScroll: true });
      }
      const top = window.scrollY + target.getBoundingClientRect().top - headerBottom;
      window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [isBookingDestination, isMobileBooking, location.hash, location.key, pageState.loading, showcaseVehicleSlug]);

  useEffect(() => {
    const bookingSection = bookingSectionRef.current;

    if (!bookingSection || shouldPrepareBooking) {
      return undefined;
    }

    if (!("IntersectionObserver" in window)) {
      setShouldPrepareBooking(true);
      return undefined;
    }

    const observer = new window.IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldPrepareBooking(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );

    observer.observe(bookingSection);

    return () => observer.disconnect();
  }, [shouldPrepareBooking]);

  useEffect(() => {
    if (!shouldPrepareBooking) {
      return undefined;
    }

    let ignore = false;

    async function loadCaptcha() {
      setCaptchaState((current) => ({
        ...current,
        initialized: true,
        loading: true,
        proofError: ""
      }));

      try {
        const captcha = await fetchBookingCaptcha();

        if (!ignore) {
          const derivedCaptchaAnswer = deriveCaptchaAnswer(captcha);

          setCaptchaState({
            initialized: true,
            loading: false,
            prompt: captcha.prompt,
            token: captcha.token,
            proofChallenge: captcha.proofOfWork?.challenge ?? "",
            proofDifficulty: Number(captcha.proofOfWork?.difficulty ?? 0),
            proofNonce: "",
            proofLoading: true,
            proofReady: false,
            proofError: ""
          });
          setFormData((current) => ({
            ...current,
            captchaAnswer: derivedCaptchaAnswer
          }));
          setTurnstileState((current) => buildTurnstileState(captcha, current.resetKey));
        }
      } catch (error) {
        if (!ignore) {
          setCaptchaState({
            initialized: true,
            loading: false,
            prompt: "",
            token: "",
            proofChallenge: "",
            proofDifficulty: 0,
            proofNonce: "",
            proofLoading: false,
            proofReady: false,
            proofError: error?.message || "Không thể tải xác thực đặt xe. Vui lòng thử lại."
          });
          setTurnstileState((current) => buildFallbackTurnstileState(current.resetKey));
        }
      }
    }

    loadCaptcha();

    return () => {
      ignore = true;
    };
  }, [shouldPrepareBooking]);

  useEffect(() => {
    let cancelled = false;

    async function runProofOfWork() {
      if (!captchaState.token || !captchaState.proofChallenge || !captchaState.proofDifficulty) {
        return;
      }

      try {
        const proofNonce = await solveProofOfWork({
          challenge: captchaState.proofChallenge,
          difficulty: captchaState.proofDifficulty
        });

        if (!cancelled) {
          setCaptchaState((current) => ({
            ...current,
            proofNonce,
            proofLoading: false,
            proofReady: true,
            proofError: ""
          }));
        }
      } catch (error) {
        if (!cancelled) {
          setCaptchaState((current) => ({
            ...current,
            proofNonce: "",
            proofLoading: false,
            proofReady: false,
            proofError: error.message
          }));
        }
      }
    }

    if (captchaState.proofLoading) {
      runProofOfWork();
    }

    return () => {
      cancelled = true;
    };
  }, [
    captchaState.proofChallenge,
    captchaState.proofDifficulty,
    captchaState.proofLoading,
    captchaState.token
  ]);

  const settingsMap = useMemo(
    () => Object.fromEntries(siteSettings.map((item) => [item.key, item.value])),
    [siteSettings]
  );
  const siteLogoUrl = settingsMap.logo_url ? resolveAssetUrl(settingsMap.logo_url) : "";
  const heroBackgroundUrl = settingsMap.hero_background_url
    ? resolveAssetUrl(settingsMap.hero_background_url)
    : "";

  useEffect(() => {
    applyDocumentBranding({
      faviconUrl: settingsMap.favicon_url
    });
  }, [settingsMap.favicon_url]);

  useEffect(() => {
    const siteName = settingsMap.site_name ?? "Nhà xe Định Dung";
    const configuredTitle = settingsMap.browser_title?.trim();
    const legacyBrowserTitles = new Set([
      "Nhà xe Định Dung | Website nhà xe",
      "Nhà xe Định Dung | Thuê xe du lịch tại Thanh Hóa"
    ]);
    const title =
      configuredTitle && !legacyBrowserTitles.has(configuredTitle)
        ? configuredTitle
        : `${siteName} | Thuê xe hợp đồng tại Thanh Hóa`;
    const configuredDescription = settingsMap.hero_subtitle?.trim();
    const description =
      configuredDescription && !configuredDescription.startsWith("Chuyên xe ")
        ? configuredDescription
        : "Cho thuê xe hợp đồng từ 4 đến 45 chỗ cho du lịch, cưới hỏi, công tác, sự kiện và đưa đón sân bay tại Thanh Hóa.";
    const servicesForSchema = services.map((item) => item.title).filter(Boolean);

    applySeo({
      title,
      description,
      canonicalPath: "/",
      image: heroBackgroundUrl || siteLogoUrl || "/favicon.svg",
      type: "website",
      siteName,
      keywords:
        "thuê xe hợp đồng Thanh Hóa, nhà xe Thanh Hóa, thuê xe du lịch Thanh Hóa, xe cưới Thanh Hóa, xe sân bay",
      schema: buildLocalBusinessSchema({
        siteName,
        description,
        url: resolveCanonicalUrl("/"),
        image: heroBackgroundUrl || siteLogoUrl || "/favicon.svg",
        logo: siteLogoUrl || "/favicon.svg",
        hotline: settingsMap.hotline,
        address: settingsMap.address,
        zalo: settingsMap.zalo,
        groupLink: settingsMap.group_link,
        services: servicesForSchema
      })
    });
  }, [
    heroBackgroundUrl,
    services,
    settingsMap.address,
    settingsMap.browser_title,
    settingsMap.hero_subtitle,
    settingsMap.group_link,
    settingsMap.hotline,
    settingsMap.site_name,
    settingsMap.zalo,
    siteLogoUrl
  ]);

  const flattenedVehicles = useMemo(
    () =>
      vehicleCategories.flatMap((category) =>
        (category.vehicles ?? []).map((vehicle) => ({
          ...vehicle,
          categoryName: category.name
        }))
      ),
    [vehicleCategories]
  );

  const showcaseVehicles = useMemo(
    () => orderShowcaseVehicles(flattenedVehicles),
    [flattenedVehicles]
  );

  const bookingVehicle = flattenedVehicles.find((vehicle) => vehicle.slug === formData.vehicleSlug);
  const bookingVehicleName = bookingVehicle?.name?.trim();
  const bookingVehicleNote = bookingVehicleName
    ? `Mẫu xe mong muốn: ${bookingVehicleName}`.slice(0, BOOKING_NOTE_MAX_LENGTH)
    : "";
  const noteMaxLength = Math.max(
    0,
    BOOKING_NOTE_MAX_LENGTH - (bookingVehicleNote ? bookingVehicleNote.length + 1 : 0)
  );
  const bookingNote = [bookingVehicleNote, formData.note.trim()].filter(Boolean).join("\n");

  const preferredVehicleSlug = selectedVehicleSlug ?? showcaseVehicleSlug ?? bookingVehicleSlug;
  const selectedVehicle =
    showcaseVehicles.find((vehicle) => vehicle.slug === preferredVehicleSlug) ??
    showcaseVehicles[0] ??
    null;

  const selectedVehicleGallery = useMemo(
    () =>
      (selectedVehicle?.images ?? []).map((image) => ({
        ...image,
        fullUrl: resolveAssetUrl(image.imageUrl)
      })),
    [selectedVehicle]
  );

  function handleSelectShowcaseVehicle(slug) {
    if (slug === selectedVehicle?.slug) return;
    setSelectedVehicleSlug(slug);
    setSelectedImageUrl("");
  }

  async function refreshCaptcha() {
    setCaptchaState((current) => ({
      ...current,
      initialized: true,
      loading: true,
      prompt: "",
      token: "",
      proofChallenge: "",
      proofDifficulty: 0,
      proofNonce: "",
      proofLoading: true,
      proofReady: false,
      proofError: ""
    }));
    setTurnstileState((current) => buildFallbackTurnstileState(current.resetKey));

    try {
      const captcha = await fetchBookingCaptcha();
      const derivedCaptchaAnswer = deriveCaptchaAnswer(captcha);

      setCaptchaState({
        initialized: true,
        loading: false,
        prompt: captcha.prompt,
        token: captcha.token,
        proofChallenge: captcha.proofOfWork?.challenge ?? "",
        proofDifficulty: Number(captcha.proofOfWork?.difficulty ?? 0),
        proofNonce: "",
        proofLoading: true,
        proofReady: false,
        proofError: ""
      });
      setFormData((current) => ({
        ...current,
        captchaAnswer: derivedCaptchaAnswer
      }));
      setTurnstileState((current) => buildTurnstileState(captcha, current.resetKey));
    } catch (error) {
      setCaptchaState({
        initialized: true,
        loading: false,
        prompt: "",
        token: "",
        proofChallenge: "",
        proofDifficulty: 0,
        proofNonce: "",
        proofLoading: false,
        proofReady: false,
        proofError: error?.message || "Không thể tải xác thực đặt xe. Vui lòng thử lại."
      });
      setTurnstileState((current) => buildFallbackTurnstileState(current.resetKey));
    }
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setFieldErrors((current) => {
      const key = name === "vehicleSlug" ? "note" : name;
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    setSubmitState((current) =>
      current.error || current.message ? { loading: false, message: "", error: "" } : current
    );
    setFormData((current) => ({ ...current, [name]: value }));
  }

  function handleBookingIntent() {
    setShouldPrepareBooking(true);
  }

  function handleTurnstileTokenChange(token) {
    setTurnstileState((current) => ({
      ...current,
      token,
      error: token ? "" : current.error
    }));
  }

  function handleTurnstileError(errorMessage) {
    setTurnstileState((current) => ({
      ...current,
      token: "",
      error: errorMessage
    }));
  }

  function getBookingFieldErrors(details) {
    const errors = {};
    if (details.customerName.length < 2 || details.customerName.length > 100) {
      errors.customerName = "Nhập họ và tên từ 2 đến 100 ký tự.";
    }
    const phoneLength = details.phoneNumber.replace(/\D/g, "").length;
    if (phoneLength < 8 || phoneLength > 15 || details.phoneNumber.length > 20) {
      errors.phoneNumber = "Nhập số điện thoại hợp lệ, từ 8 đến 15 chữ số.";
    }
    const tripDate = new Date(`${details.tripDate}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(details.tripDate) ||
      Number.isNaN(tripDate.getTime()) ||
      tripDate.toISOString().slice(0, 10) !== details.tripDate ||
      details.tripDate < getMinimumBookingDate()) {
      errors.tripDate = "Chọn ngày đi từ hôm nay trở đi.";
    }
    if (!Number.isInteger(details.passengerCount) || details.passengerCount < 1 || details.passengerCount > 200) {
      errors.passengerCount = "Nhập số người từ 1 đến 200.";
    }
    if (details.pickupLocation.length < 2 || details.pickupLocation.length > 200) {
      errors.pickupLocation = "Nhập điểm đón từ 2 đến 200 ký tự.";
    }
    if (details.dropoffLocation.length < 2 || details.dropoffLocation.length > 200) {
      errors.dropoffLocation = "Nhập điểm đến từ 2 đến 200 ký tự.";
    }
    if (details.note.length > BOOKING_NOTE_MAX_LENGTH) {
      errors.note = `Rút gọn ghi chú còn tối đa ${noteMaxLength} ký tự.`;
    }
    return errors;
  }

  function getBookingVerificationError() {
    if (!captchaState.token) {
      return "Không thể tải captcha. Vui lòng thử lại sau ít phút.";
    }

    if (!formData.captchaAnswer) {
      return "Hệ thống xác thực chưa sẵn sàng. Vui lòng thử lại.";
    }

    if (captchaState.proofLoading) {
      return "Hệ thống đang hoàn tất xác thực chống bot. Vui lòng chờ thêm một chút.";
    }

    if (!captchaState.proofNonce) {
      return captchaState.proofError || "Xác thực chống bot chưa sẵn sàng. Vui lòng thử lại.";
    }

    if (turnstileState.enabled && !turnstileState.token) {
      return turnstileState.error || "Vui lòng hoàn tất xác thực Cloudflare trước khi gửi.";
    }

    return "";
  }

  function handleOpenFleetGallery(title, images, index = 0) {
    if (!images?.length) return;
    setFleetGalleryState({
      open: true,
      title,
      images,
      currentIndex: index
    });
  }

  function handleCloseFleetGallery() {
    setFleetGalleryState((current) => ({
      ...current,
      open: false
    }));
  }

  function handleFleetGalleryIndexChange(nextIndex) {
    setFleetGalleryState((current) => ({
      ...current,
      currentIndex:
        ((nextIndex % current.images.length) + current.images.length) % current.images.length
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (bookingInFlightRef.current) return;

    const bookingDetails = {
      customerName: formData.customerName.trim(),
      phoneNumber: formData.phoneNumber.trim(),
      tripDate: formData.tripDate,
      passengerCount: Number(formData.passengerCount),
      pickupLocation: formData.pickupLocation.trim(),
      dropoffLocation: formData.dropoffLocation.trim(),
      note: bookingNote
    };
    const nextErrors = getBookingFieldErrors(bookingDetails);
    setFieldErrors(nextErrors);
    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      setSubmitState({ loading: false, message: "", error: "" });
      const field = event.currentTarget.elements.namedItem(firstInvalidField);
      const row = field?.closest("[data-booking-field]");
      if (row) {
        field.focus({ preventScroll: true });
        const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
        const top = window.scrollY + row.getBoundingClientRect().top - headerBottom - 16;
        window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
      }
      return;
    }

    const verificationError = getBookingVerificationError();
    if (verificationError) {
      setSubmitState({ loading: false, message: "", error: verificationError });
      return;
    }

    const detailsKey = JSON.stringify(bookingDetails);
    bookingInFlightRef.current = true;
    setSubmitState({ loading: true, message: "", error: "" });

    try {
      // Verification tokens change on retry. The request ID follows only the trip details.
      if (bookingSubmissionRef.current?.detailsKey !== detailsKey) {
        bookingSubmissionRef.current = { detailsKey, id: createBookingSubmissionId() };
      }

      await createBookingRequest({
        ...bookingDetails,
        submissionId: bookingSubmissionRef.current.id,
        bookingCaptchaToken: captchaState.token,
        bookingCaptchaAnswer: formData.captchaAnswer.trim(),
        bookingProofNonce: captchaState.proofNonce,
        turnstileToken: turnstileState.token,
        website: formData.website
      });
      bookingSubmissionRef.current = null;
      setSubmitState({
        loading: false,
        message: "Yêu cầu đã được gửi. Chúng tôi sẽ liên hệ sớm.",
        error: ""
      });
      setFormData((current) => ({
        ...current,
        customerName: "",
        phoneNumber: "",
        tripDate: "",
        passengerCount: "",
        pickupLocation: "",
        dropoffLocation: "",
        note: "",
        captchaAnswer: "",
        website: ""
      }));
    } catch (error) {
      setSubmitState({
        loading: false,
        message: "",
        error: error?.message || "Không thể gửi yêu cầu lúc này."
      });
      setFormData((current) => ({
        ...current,
        captchaAnswer: ""
      }));
    } finally {
      bookingInFlightRef.current = false;
    }
    await refreshCaptcha();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <SiteHeader
        siteName={settingsMap.site_name}
        siteTagline={settingsMap.site_tagline}
        hotline={settingsMap.hotline}
        logoUrl={siteLogoUrl}
        bookingHref={bookingHref}
      />
      <main id="main-content" tabIndex="-1">
        <HeroSection
          heroTitle={settingsMap.hero_title}
          heroSubtitle={settingsMap.hero_subtitle}
          hotline={settingsMap.hotline}
          siteName={settingsMap.site_name}
          backgroundImageUrl={heroBackgroundUrl}
        />
        {pageState.fleetError ? (
          <p role="status" className="site-shell mx-auto px-4 pt-4 text-sm font-semibold text-rose-700 sm:px-6">
            {pageState.fleetError}
          </p>
        ) : null}
        <FleetSection
          vehicleCategories={vehicleCategories}
          resolveAssetUrl={resolveAssetUrl}
          onOpenGallery={handleOpenFleetGallery}
        />
        <VehicleShowcaseSection
          flattenedVehicles={showcaseVehicles}
          setSelectedVehicleSlug={handleSelectShowcaseVehicle}
          selectedVehicle={selectedVehicle}
          selectedVehicleGallery={selectedVehicleGallery}
          selectedImageUrl={selectedImageUrl}
          setSelectedImageUrl={setSelectedImageUrl}
          panelRef={showcasePanelRef}
          hotline={settingsMap.hotline}
        />
        <ServicesSection
          services={services}
          error={pageState.servicesError}
          hotline={settingsMap.hotline}
          address={settingsMap.address}
        />
        <ProcessSection />
        <BookingSection
          sectionRef={bookingSectionRef}
          onBookingIntent={handleBookingIntent}
          hotline={settingsMap.hotline}
          address={settingsMap.address}
          formData={{ ...formData, vehicleSlug: bookingVehicle?.slug ?? "" }}
          fieldErrors={fieldErrors}
          vehicles={showcaseVehicles}
          noteMaxLength={noteMaxLength}
          submitState={submitState}
          captchaState={captchaState}
          turnstileState={turnstileState}
          handleTurnstileTokenChange={handleTurnstileTokenChange}
          handleTurnstileError={handleTurnstileError}
          handleCaptchaRetry={refreshCaptcha}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
        />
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
      {fleetGalleryState.open ? (
        <VehicleGalleryLightbox
          gallery={fleetGalleryState.images}
          title={fleetGalleryState.title}
          currentIndex={fleetGalleryState.currentIndex}
          onClose={handleCloseFleetGallery}
          onPrev={() => handleFleetGalleryIndexChange(fleetGalleryState.currentIndex - 1)}
          onNext={() => handleFleetGalleryIndexChange(fleetGalleryState.currentIndex + 1)}
          onSelect={handleFleetGalleryIndexChange}
        />
      ) : null}
    </div>
  );
}
