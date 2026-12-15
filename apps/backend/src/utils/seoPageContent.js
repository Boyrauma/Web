const legacyHeroTitles = new Set([
  "Vạn dặm bình an, trọn vẹn niềm tin",
  "Đi đúng giờ, về đúng hẹn."
]);
const legacyHeroSubtitles = new Set([
  "Chuyên xe 4-7 chỗ, 16 chỗ, 29-35-45 chỗ cho du lịch, cưới hỏi, sự kiện và đưa đón sân bay tại Thanh Hóa.",
  "Chuyên xe 7 chỗ, 16 chỗ, 29-35 chỗ cho du lịch, cưới hỏi, sự kiện và đưa đón sân bay tại Thanh Hóa.",
  "Nhận lịch gia đình, sân bay, cưới hỏi và đoàn công tác tại Thanh Hóa."
]);

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function fillReactRoot(template, content, rootData = {}) {
  const attributes = Object.entries(rootData)
    .map(([key, value]) => ` data-${key}="${escapeHtml(value)}"`)
    .join("");
  return template.replace(
    /(<div\s+id=["']root["']\s*)>\s*(<\/div>)/i,
    (_match, opening, closing) => `${opening}${attributes}>${content}${closing}`
  );
}

function getContactNumber(hotline) {
  return String(hotline || "0979860498").replace(/[^\d+]/g, "");
}

export function getHeroImageSource(value, baseUrl) {
  if (!value) return "";
  const image = URL.parse(value, baseUrl);
  if (!image || !["http:", "https:"].includes(image.protocol) || image.username || image.password) return "";
  return image.origin === new URL(baseUrl).origin && !image.pathname.startsWith("//")
    ? `${image.pathname}${image.search}`
    : image.href;
}

export function renderHomePageContent(settings, baseUrl) {
  const siteName = settings.site_name || "Nhà xe Định Dung";
  const customTitle = settings.hero_title?.trim();
  const customSubtitle = settings.hero_subtitle?.trim();
  const heroTitle = customTitle && !legacyHeroTitles.has(customTitle)
    ? customTitle
    : "Đúng xe, đúng lịch, an tâm trọn hành trình.";
  const heroSubtitle = customSubtitle && !legacyHeroSubtitles.has(customSubtitle)
    ? customSubtitle
    : "Cho thuê xe hợp đồng từ 4 đến 45 chỗ cho du lịch, cưới hỏi, công tác, sự kiện và đưa đón sân bay.";
  const heroImage = getHeroImageSource(settings.hero_background_url, baseUrl);
  const background = heroImage
    ? `<img src="${escapeHtml(heroImage)}" alt="" fetchpriority="high" class="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-80">`
    : "";
  const phone = getContactNumber(settings.hotline);

  return `
    <main id="main-content">
      <section class="hero-surface relative w-full overflow-hidden border-b border-[#c8ab74]/35">
        ${background}
        <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(211,178,119,0.16),transparent_26%),radial-gradient(circle_at_82%_18%,rgba(255,255,255,0.08),transparent_22%),linear-gradient(135deg,rgba(12,24,46,0.42),rgba(23,39,69,0.34),rgba(22,41,75,0.44))]"></div>
        <div class="relative mx-auto flex min-h-[min(33rem,80svh)] w-full max-w-[1320px] items-center justify-center px-4 py-9 text-center sm:min-h-[680px] sm:px-6 sm:py-16 lg:py-24">
          <div class="min-w-0 max-w-[920px]">
            <h1 class="display-serif hero-text-strong break-words text-[length:clamp(1.75rem,7.5vw,2.15rem)] leading-[1.02] tracking-[-0.035em] text-white sm:text-[3.8rem] lg:text-[4.9rem]">${escapeHtml(siteName)}</h1>
            <p class="display-serif hero-text-strong mx-auto mt-3 max-w-[920px] break-words text-[length:clamp(1.9rem,8.7vw,2.45rem)] leading-[1.08] text-[#f6efe3] sm:mt-5 sm:text-[3.3rem] lg:text-[4rem]">${escapeHtml(heroTitle)}</p>
            <div class="hero-text-soft mx-auto mt-5 max-w-[860px] space-y-3 sm:mt-7 sm:space-y-4">
              <p class="mx-auto max-w-[860px] text-base font-semibold leading-6 text-slate-100 sm:text-lg sm:leading-7">Dịch vụ xe hợp đồng riêng, phục vụ tận nơi theo lịch trình của khách hàng.</p>
              <p class="mx-auto max-w-[640px] break-words text-base font-semibold leading-6 text-slate-100 sm:text-lg sm:leading-7">${escapeHtml(heroSubtitle)}</p>
              <p class="mx-auto max-w-[860px] text-base font-semibold leading-6 text-slate-100 sm:text-lg sm:leading-7">Nhận xe riêng theo chuyến · Lịch trình theo nhu cầu · Phục vụ gia đình, doanh nghiệp và đoàn khách.</p>
            </div>
            <div class="mt-6 sm:mt-10">
              <a href="tel:${phone}" class="hero-text-soft hotline-glow inline-flex rounded-full border border-[#d3b277]/30 bg-white/12 px-5 py-3 text-base font-extrabold uppercase tracking-[0.18em] text-white sm:px-7 sm:py-4 sm:text-lg">Hotline: ${escapeHtml(settings.hotline || "0979 860 498")}</a>
            </div>
          </div>
        </div>
      </section>
    </main>`;
}

export function renderVehiclePageContent(vehicle, settings) {
  if (!vehicle) {
    return `
      <main id="main-content" class="site-shell mx-auto px-4 py-16 sm:px-6">
        <section class="mt-8 rounded-[2rem] border border-[#e4d5bb] bg-white/92 p-8 text-center sm:p-12">
          <h1 class="mt-3 text-3xl font-extrabold text-brand-navy">Dòng xe này hiện không còn hiển thị</h1>
          <p class="mx-auto mt-4 max-w-2xl text-slate-600">Hãy quay lại đội xe để xem các dòng xe đang phục vụ và gửi nhu cầu để nhà xe tư vấn.</p>
          <a href="/#doi-xe" class="mt-7 inline-flex rounded-full bg-[#14233c] px-6 py-3 font-bold text-white">Xem đội xe</a>
        </section>
      </main>`;
  }

  const category = vehicle.category?.name;
  const description = vehicle.description || vehicle.shortDescription;
  const bookingHref = `/?xe=${encodeURIComponent(vehicle.slug)}#booking`;
  const bookingAnchor = escapeHtml(bookingHref);
  const phone = getContactNumber(settings.hotline);

  return `
    <main id="main-content" class="site-shell mx-auto px-4 py-16 sm:px-6">
      <section class="vehicle-detail-content mt-8 rounded-3xl border border-[#e4d5bb] bg-white/90 p-3 shadow-premium sm:p-5">
        ${category ? `<p class="text-xs font-bold uppercase tracking-[0.2em] text-brand-amber">${escapeHtml(category)}</p>` : ""}
        <h1 class="mt-1.5 break-words text-3xl font-extrabold leading-tight text-brand-navy sm:text-4xl">${escapeHtml(vehicle.name)}</h1>
        <p class="mt-1.5 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-brand-navy">${escapeHtml(vehicle.seatCount)} chỗ</p>
        ${description ? `<p class="mt-2 text-sm leading-5 text-slate-600">${escapeHtml(description)}</p>` : ""}
        <div class="mt-auto flex flex-wrap gap-2 pt-3">
          <a href="tel:${phone}" class="inline-flex min-h-11 min-w-28 items-center justify-center rounded-xl bg-[#14233c] px-4 py-2 text-sm font-bold text-white">Gọi tư vấn</a>
          <a href="${bookingAnchor}" class="inline-flex min-h-11 min-w-28 items-center justify-center rounded-xl border border-brand-navy px-4 py-2 text-sm font-bold text-brand-navy">Đặt lịch</a>
        </div>
      </section>
    </main>`;
}
