import { afterEach, describe, expect, it } from "vitest";
import { applySeo, buildLocalBusinessSchema, buildVehicleSchema, resolveCanonicalUrl } from "./seo";

const initialHead = document.head.innerHTML;

afterEach(() => {
  document.head.innerHTML = initialHead;
});

describe("page SEO", () => {
  it("keeps the server-provided origin through client-side navigation", () => {
    document.head.innerHTML = '<link rel="canonical" href="https://nhaxedinhdung.vn/xe/santafe" data-site-origin="https://nhaxedinhdung.vn" />';

    applySeo({ canonicalPath: "/xe/santafe", image: "/image/santafe.webp" });

    const canonical = document.head.querySelector('link[rel="canonical"]');
    const ogUrl = document.head.querySelector('meta[property="og:url"]');
    expect(canonical.href).toBe("https://nhaxedinhdung.vn/xe/santafe");
    expect(ogUrl.content).toBe(canonical.href);
    expect(document.head.querySelector('meta[property="og:image"]').content).toBe(
      "https://nhaxedinhdung.vn/image/santafe.webp"
    );

    applySeo({ canonicalPath: "/" });
    expect(canonical.href).toBe("https://nhaxedinhdung.vn/");
    expect(ogUrl.content).toBe(canonical.href);
  });

  it("uses the current dev server origin for a static template", () => {
    document.head.innerHTML = '<link rel="canonical" href="https://nhaxedinhdung.vn/" />';

    expect(resolveCanonicalUrl("/xe/santafe")).toBe(`${window.location.origin}/xe/santafe`);
  });

  it("uses supported schema types and canonical URLs for the business and vehicles", () => {
    document.head.innerHTML = '<link rel="canonical" data-site-origin="https://nhaxedinhdung.vn" />';
    const homepageUrl = resolveCanonicalUrl("/");
    const canonicalUrl = resolveCanonicalUrl("/xe/santafe");
    const address = "555 Quang Trung 2, Phường Hạc Thành, Thanh Hóa";
    const siteName = "Nhà xe Định Dung";
    const [business, website] = buildLocalBusinessSchema({
      siteName,
      url: homepageUrl,
      image: "/image/hero.webp",
      logo: "/image/logo.webp",
      address
    });
    const [service, breadcrumbs] = buildVehicleSchema({
      vehicle: { name: "Hyundai Santa Fe" },
      siteName,
      canonicalUrl,
      address,
      images: ["/image/santafe.webp"]
    });

    expect(business).toMatchObject({
      "@type": "LocalBusiness",
      url: homepageUrl,
      image: "https://nhaxedinhdung.vn/image/hero.webp",
      logo: "https://nhaxedinhdung.vn/image/logo.webp",
      address: { "@type": "PostalAddress", streetAddress: address, addressCountry: "VN" }
    });
    expect(website).toMatchObject({ "@type": "WebSite", url: homepageUrl });
    expect(service).toMatchObject({
      "@type": "Service",
      url: canonicalUrl,
      image: ["https://nhaxedinhdung.vn/image/santafe.webp"],
      provider: { "@type": "LocalBusiness", url: homepageUrl, address: business.address }
    });
    expect(breadcrumbs.itemListElement.map(({ item }) => item)).toEqual([homepageUrl, canonicalUrl]);
  });
});
