import { env } from "../config/env.js";

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_VERIFY_TIMEOUT_MS = 8000;
const TURNSTILE_SERVICE_ERRORS = ["internal-error", "missing-input-secret", "invalid-input-secret"];

function verificationUnavailable() {
  return {
    ok: false,
    statusCode: 503,
    message: "Không thể xác minh chống bot lúc này. Vui lòng thử lại sau ít phút."
  };
}

export async function verifyTurnstileToken({ token, remoteIp }) {
  if (!env.turnstileEnabled) {
    return { ok: true, skipped: true };
  }

  if (!token || typeof token !== "string" || !token.trim()) {
    return {
      ok: false,
      statusCode: 400,
      message: "Vui lòng hoàn tất xác thực Cloudflare trước khi gửi."
    };
  }

  const requestBody = new URLSearchParams({
    secret: env.turnstileSecretKey,
    response: token.trim()
  });

  if (remoteIp) {
    requestBody.set("remoteip", remoteIp);
  }

  let verificationData;

  try {
    const verificationResponse = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: requestBody.toString(),
      signal: globalThis.AbortSignal.timeout(TURNSTILE_VERIFY_TIMEOUT_MS)
    });

    if (!verificationResponse.ok) {
      await verificationResponse.body?.cancel();
      return verificationUnavailable();
    }

    verificationData = await verificationResponse.json();
  } catch {
    return verificationUnavailable();
  }

  if (verificationData?.success === true) {
    return { ok: true };
  }

  const errorCodes = Array.isArray(verificationData?.["error-codes"])
    ? verificationData["error-codes"]
    : [];

  if (verificationData?.success !== false || errorCodes.some((code) => TURNSTILE_SERVICE_ERRORS.includes(code))) {
    return verificationUnavailable();
  }

  if (errorCodes.includes("timeout-or-duplicate")) {
    return {
      ok: false,
      statusCode: 400,
      message: "Phiên xác thực Cloudflare đã hết hạn. Vui lòng xác thực lại trước khi gửi."
    };
  }

  return {
    ok: false,
    statusCode: 400,
    message: "Xác thực Cloudflare không hợp lệ. Vui lòng thử lại."
  };
}
