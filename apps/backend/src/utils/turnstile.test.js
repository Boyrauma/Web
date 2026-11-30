import assert from "node:assert/strict";
import test from "node:test";
import dotenv from "dotenv";

const fixtureEnv = {
  NODE_ENV: "production",
  JWT_SECRET: "test-only-jwt-secret-for-turnstile-verification",
  CORS_ORIGINS: "https://example.test",
  TRUST_PROXY_HOPS: "0",
  TURNSTILE_SITE_KEY: "test-site-key",
  TURNSTILE_SECRET_KEY: "test-secret-key"
};

let verifyTurnstileToken;

test.before(async (t) => {
  const originalEnv = Object.fromEntries(
    Object.keys(fixtureEnv).map((name) => [name, process.env[name]])
  );
  const config = t.mock.method(dotenv, "config", () => ({ parsed: {} }));

  try {
    Object.assign(process.env, fixtureEnv);
    ({ verifyTurnstileToken } = await import("./turnstile.js"));
  } finally {
    config.mock.restore();
    for (const [name, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    }
  }
});

function waitForAbort(signal) {
  return new Promise((_, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

for (const phase of ["headers", "body"]) {
  test(`fails closed when Siteverify times out while reading the ${phase}`, async (t) => {
    const controller = new globalThis.AbortController();
    const deadline = t.mock.method(globalThis.AbortSignal, "timeout", () => controller.signal);
    let bodyRead = false;
    const upstream = t.mock.method(globalThis, "fetch", async (_url, { signal }) => {
      if (phase === "headers") return waitForAbort(signal);

      return {
        ok: true,
        json() {
          bodyRead = true;
          return waitForAbort(signal);
        }
      };
    });

    const verification = verifyTurnstileToken({ token: "test-token" });
    assert.deepEqual(deadline.mock.calls[0].arguments, [8000]);
    assert.equal(upstream.mock.calls[0].arguments[1].signal, controller.signal);
    await Promise.resolve();
    assert.equal(bodyRead, phase === "body");

    controller.abort(new globalThis.DOMException("Timed out", "TimeoutError"));
    const result = await verification;
    assert.equal(result.ok, false);
    assert.equal(result.statusCode, 503);
    assert.equal(upstream.mock.callCount(), 1);
  });
}

for (const [scenario, upstream] of [
  ["an upstream HTTP failure", async () => ({ ok: false, json: async () => ({}) })],
  ["a malformed Siteverify response", async () => ({
    ok: true,
    json: async () => { throw new SyntaxError("Invalid JSON"); }
  })],
  ["a Cloudflare internal error", async () => ({
    ok: true,
    json: async () => ({ success: false, "error-codes": ["internal-error"] })
  })],
  ["an invalid server-side secret", async () => ({
    ok: true,
    json: async () => ({ success: false, "error-codes": ["invalid-input-secret"] })
  })]
]) {
  test(`returns 503 for ${scenario}`, async (t) => {
    t.mock.method(globalThis, "fetch", upstream);

    const result = await verifyTurnstileToken({ token: "test-token" });

    assert.equal(result.ok, false);
    assert.equal(result.statusCode, 503);
  });
}

test("preserves invalid and expired challenge responses as client errors", async (t) => {
  for (const errorCode of ["invalid-input-response", "timeout-or-duplicate"]) {
    const upstream = t.mock.method(globalThis, "fetch", async () => ({
      ok: true,
      json: async () => ({ success: false, "error-codes": [errorCode] })
    }));

    const result = await verifyTurnstileToken({ token: "test-token" });
    assert.equal(result.ok, false);
    assert.equal(result.statusCode, 400);
    upstream.mock.restore();
  }
});

test("returns success for a verified challenge", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => ({ success: true })
  }));

  assert.deepEqual(await verifyTurnstileToken({ token: "test-token" }), { ok: true });
});
