import assert from "node:assert/strict";
import test from "node:test";
import { fillReactRoot, getHeroImageSource, renderHomePageContent, renderVehiclePageContent } from "./seoPageContent.js";

const baseUrl = "https://example.test";
const template = '<body><div id="root"></div><script type="module" src="/assets/app.js"></script></body>';

test("homepage HTML puts the real visible hero content inside the React root", () => {
  const html = fillReactRoot(template, renderHomePageContent({
    site_name: "Nhà xe Định Dung",
    hero_title: "Đi đúng giờ, về đúng hẹn.",
    hero_subtitle: "Xe riêng đón tận nơi tại Thanh Hóa.",
    hero_background_url: "/image/branding/hero.webp",
    hotline: "0979 860 498"
  }, baseUrl));

  assert.match(html, /<div id="root">\s*<main id="main-content">/);
  assert.match(html, /<h1[^>]*>Nhà xe Định Dung<\/h1>/);
  assert.match(html, /Đúng xe, đúng lịch, an tâm trọn hành trình\./);
  assert.match(html, /Xe riêng đón tận nơi tại Thanh Hóa\./);
  assert.match(html, /src="\/image\/branding\/hero\.webp"/);
  assert.match(html, /href="tel:0979860498"/);
  assert.equal(html.match(/id="root"/g).length, 1);
  assert.ok(html.endsWith('<script type="module" src="/assets/app.js"></script></body>'));
});

test("renders the current vehicle description and escapes administrator-provided content", () => {
  const html = fillReactRoot(template, renderVehiclePageContent({
    name: 'Xe A $& <script>alert("name")</script>',
    seatCount: 7,
    description: "Phù hợp gia đình & chuyến đi riêng.",
    shortDescription: "Mô tả cũ",
    slug: "xe-a",
    category: { name: "4–7 chỗ" }
  }, {}));

  assert.match(html, /<h1[^>]*>Xe A \$&amp; &lt;script&gt;alert\(&quot;name&quot;\)&lt;\/script&gt;<\/h1>/);
  assert.match(html, /7 chỗ<\/p>/);
  assert.match(html, /Phù hợp gia đình &amp; chuyến đi riêng\./);
  assert.match(html, /href="\/\?xe=xe-a#booking"/);
  assert.doesNotMatch(html, /<script>alert\(|Mô tả cũ/);
});

test("home hero data remains inside escaped attributes and shares the rendered image source", () => {
  const settings = {
    hero_title: 'Xe "riêng" <b> & an toàn',
    hero_background_url: "https://example.test/image/branding/hero.webp?x=1&y=2"
  };
  const html = fillReactRoot(template, renderHomePageContent(settings, baseUrl), {
    "hero-title": settings.hero_title,
    "hero-subtitle": settings.hero_subtitle,
    "hero-background-url": getHeroImageSource(settings.hero_background_url, baseUrl)
  });

  assert.match(html, /data-hero-title="Xe &quot;riêng&quot; &lt;b&gt; &amp; an toàn"/);
  assert.match(html, /data-hero-subtitle=""/);
  assert.match(html, /data-hero-background-url="\/image\/branding\/hero\.webp\?x=1&amp;y=2"/);
  assert.match(html, /src="\/image\/branding\/hero\.webp\?x=1&amp;y=2"/);
  assert.equal(getHeroImageSource("https://example.test//foo/bar", baseUrl), "https://example.test//foo/bar");
});

test("missing vehicle has a visible fallback and unsafe hero URLs are excluded", () => {
  assert.match(renderVehiclePageContent(null, {}), /<h1[^>]*>Dòng xe này hiện không còn hiển thị<\/h1>/);
  assert.doesNotMatch(renderHomePageContent({ hero_background_url: "javascript:alert(1)" }, baseUrl), /<img /);
});
