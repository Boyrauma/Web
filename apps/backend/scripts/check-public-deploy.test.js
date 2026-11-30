import assert from "node:assert/strict";
import test from "node:test";
import { verifyPublicDeployment } from "./check-public-deploy.js";

const publicSiteUrl = "https://transport.example";
const frontendInternalUrl = "http://frontend:80";
const currentHtml = `<html><head>
  <script type="module" crossorigin src="/assets/index-current.js"></script>
  <link rel="modulepreload" href="/assets/vendor-current.js">
  <link rel="stylesheet" href='/assets/index-current.css'>
  <link rel="stylesheet" href="https://fonts.example/theme.css">
</head></html>`;

function fixture() {
  const responses = new Map([
    ["http://frontend/index.html", [currentHtml, "text/html; charset=utf-8"]],
    [`${publicSiteUrl}/`, [currentHtml, "text/html"]],
    [`${publicSiteUrl}/sitemap.xml`, [`<urlset><url><loc>${publicSiteUrl}/</loc></url></urlset>`, "application/xml"]],
    [`${publicSiteUrl}/assets/index-current.js`, ["import './vendor-current.js';", "text/javascript"]],
    [`${publicSiteUrl}/assets/vendor-current.js`, ["export {};", "application/javascript"]],
    [`${publicSiteUrl}/assets/index-current.css`, ["body {}", "text/css; charset=utf-8"]]
  ]);
  const requests = [];
  const fetchResource = async (url, options) => {
    requests.push(url);
    assert.equal(options.cache, undefined);
    assert.equal(options.redirect, "manual");
    assert.ok(responses.has(url), `Unexpected fetch: ${url}`);
    const [body, contentType, status = 200] = responses.get(url);
    return new Response(body, { status, headers: { "Content-Type": contentType } });
  };
  return {
    responses,
    requests,
    verify: (siteUrl = publicSiteUrl) => verifyPublicDeployment({ publicSiteUrl: siteUrl, frontendInternalUrl, fetchResource })
  };
}

test("public deploy check verifies the current build, public assets and sitemap", async () => {
  const { verify, requests } = fixture();
  assert.deepEqual(await verify(`${publicSiteUrl}/some/path`), {
    homepage: `${publicSiteUrl}/`,
    assets: 3,
    sitemap: `${publicSiteUrl}/sitemap.xml`
  });
  assert.equal(requests.length, 6);
});

test("public deploy check rejects HTML cached from an older frontend build", async () => {
  const { verify, responses } = fixture();
  responses.set(`${publicSiteUrl}/`, [currentHtml.replace("index-current.js", "index-old.js"), "text/html"]);
  await assert.rejects(verify(), /not serving the current frontend build.*index-current\.js.*index-old\.js/);
});

test("public deploy check rejects missing scripts and HTML on CSS fallback URLs", async () => {
  const { verify, responses } = fixture();
  responses.set(`${publicSiteUrl}/assets/index-current.js`, ["Missing", "text/html", 404]);
  await assert.rejects(verify(), /\/assets\/index-current\.js:.*received 404/);
  responses.set(`${publicSiteUrl}/assets/index-current.js`, ["export {};", "text/javascript"]);
  responses.set(`${publicSiteUrl}/assets/index-current.css`, [currentHtml, "text/html"]);
  await assert.rejects(verify(), /\/assets\/index-current\.css:.*received 200 \(text\/html\)/);
});

test("public deploy check requires HTTPS and a sitemap with canonical HTTPS URLs", async () => {
  const { verify, responses, requests } = fixture();
  await assert.rejects(verify("http://transport.example"), /PUBLIC_SITE_URL must be an HTTPS URL/);
  assert.equal(requests.length, 0);
  responses.set(`${publicSiteUrl}/sitemap.xml`, [
    `<urlset><url><loc>${publicSiteUrl}/</loc></url><url><loc>http://transport.example/xe/abc</loc></url></urlset>`,
    "text/xml"
  ]);
  await assert.rejects(verify(), /outside the canonical HTTPS origin/);
});
