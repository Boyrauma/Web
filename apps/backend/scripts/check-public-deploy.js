import path from "node:path";
import { setTimeout } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const javascriptTypes = ["text/javascript", "application/javascript", "text/ecmascript", "application/ecmascript"];
const requestTimeout = 8000;

function getPublicOrigin(publicSiteUrl) {
  const url = URL.parse(publicSiteUrl);
  if (!url || url.protocol !== "https:" || url.username || url.password) {
    throw new Error("PUBLIC_SITE_URL must be an HTTPS URL without credentials.");
  }
  return url.origin;
}

function getAssetPaths(html, origin, label) {
  const assetPaths = new Set();
  const attributes = html.matchAll(/<(?:link|script)\b[^>]*?\s(?:href|src)\s*=\s*(["'])([^"']+)\1/gi);

  for (const [, , value] of attributes) {
    const url = URL.parse(value, origin);
    if (url?.origin === origin && /^\/assets\/.+\.(?:m?js|css)$/i.test(url.pathname)) {
      assetPaths.add(`${url.pathname}${url.search}`);
    }
  }

  const paths = [...assetPaths];
  const pathnames = paths.map((value) => value.split("?", 1)[0]);
  if (!pathnames.some((value) => /\.m?js$/i.test(value)) || !pathnames.some((value) => /\.css$/i.test(value))) {
    throw new Error(`${label} does not reference both a built JS file and a built CSS file.`);
  }
  return paths;
}

async function readResource(fetchResource, url, contentTypes, readBody) {
  try {
    const response = await fetchResource(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(requestTimeout)
    });
    const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (response.status !== 200 || !contentTypes.includes(contentType)) {
      await response.body?.cancel();
      throw new Error(`expected HTTP 200 and ${contentTypes.join(" or ")}, received ${response.status} (${contentType || "no content type"})`);
    }
    return await readBody(response);
  } catch (error) {
    throw new Error(`${url}: ${error.cause?.message || error.message}`, { cause: error });
  }
}

export async function verifyPublicDeployment({ publicSiteUrl, frontendInternalUrl, fetchResource = fetch }) {
  const publicOrigin = getPublicOrigin(publicSiteUrl);
  const internalIndex = new URL(`${frontendInternalUrl.replace(/\/$/, "")}/index.html`).href;
  const publicHomepage = `${publicOrigin}/`;
  const publicSitemap = `${publicOrigin}/sitemap.xml`;
  const [template, homepage, sitemap] = await Promise.all([
    readResource(fetchResource, internalIndex, ["text/html"], (response) => response.text()),
    readResource(fetchResource, publicHomepage, ["text/html"], (response) => response.text()),
    readResource(fetchResource, publicSitemap, ["application/xml", "text/xml"], (response) => response.text())
  ]);

  const currentAssets = getAssetPaths(template, publicOrigin, internalIndex);
  const publicAssets = getAssetPaths(homepage, publicOrigin, publicHomepage);
  const missingAsset = currentAssets.find((asset) => !publicAssets.includes(asset));
  const unexpectedAsset = publicAssets.find((asset) => !currentAssets.includes(asset));
  if (missingAsset || unexpectedAsset) {
    throw new Error(`${publicHomepage} is not serving the current frontend build (missing ${missingAsset || "none"}, unexpected ${unexpectedAsset || "none"}). Check the HTML cache.`);
  }

  const locations = [...sitemap.matchAll(/<loc\b[^>]*>([^<]+)<\/loc>/gi)].map(([, value]) => value.trim());
  if (!/<urlset(?:\s|>)/i.test(sitemap) || !locations.includes(publicHomepage)) {
    throw new Error(`${publicSitemap} does not contain the canonical homepage in a sitemap URL set.`);
  }
  const unexpectedLocation = locations.find((value) => URL.parse(value)?.origin !== publicOrigin);
  if (unexpectedLocation) {
    throw new Error(`${publicSitemap} contains a URL outside the canonical HTTPS origin: ${unexpectedLocation}`);
  }

  await Promise.all(publicAssets.map((asset) => {
    const assetUrl = new URL(asset, publicOrigin);
    const contentTypes = /\.css$/i.test(assetUrl.pathname) ? ["text/css"] : javascriptTypes;
    return readResource(fetchResource, assetUrl.href, contentTypes, async (response) => {
      if (!(await response.arrayBuffer()).byteLength) {
        throw new Error("asset response body is empty");
      }
    });
  }));

  return { homepage: publicHomepage, assets: publicAssets.length, sitemap: publicSitemap };
}

async function main() {
  const { env } = await import("../src/config/env.js");
  getPublicOrigin(env.publicSiteUrl);
  const attempts = 8;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = await verifyPublicDeployment(env);
      console.log(`Verified ${result.homepage}, ${result.assets} built assets, and ${result.sitemap}.`);
      return;
    } catch (error) {
      console.warn(`Public check (${attempt}/${attempts}): ${error.message}`);
      if (attempt < attempts) await setTimeout(5000);
    }
  }

  throw new Error("Public verification did not pass. Check the reported URL, HTTPS/proxy configuration, and HTML cache.");
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] ?? "")) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
