import assert from "node:assert/strict";
import test from "node:test";

import { resolvePublicBaseUrl } from "./publicBaseUrl.js";

test("configured public URL wins over an HTTP proxy request", () => {
  assert.equal(
    resolvePublicBaseUrl({
      publicSiteUrl: "https://nhaxedinhdung.vn/path-is-ignored/",
      forwardedProto: "http",
      forwardedHost: "internal-host:8080",
      protocol: "http",
      host: "internal-host:8080"
    }),
    "https://nhaxedinhdung.vn"
  );
});

test("uses the first forwarded protocol and host when no public URL is configured", () => {
  assert.equal(
    resolvePublicBaseUrl({
      forwardedProto: "https, http",
      forwardedHost: "www.nhaxedinhdung.vn, internal-host",
      protocol: "http",
      host: "internal-host"
    }),
    "https://www.nhaxedinhdung.vn"
  );
});

test("falls back to the direct request origin", () => {
  assert.equal(
    resolvePublicBaseUrl({ protocol: "http", host: "localhost:8080" }),
    "http://localhost:8080"
  );
});

test("rejects non-web URL protocols", () => {
  assert.throws(
    () => resolvePublicBaseUrl({ publicSiteUrl: "javascript:alert(1)" }),
    /must use HTTP or HTTPS/
  );
});
