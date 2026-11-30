import { useEffect, useRef, useState } from "react";

const SCRIPT_LOAD_TIMEOUT_MS = 12000;
let turnstileScriptPromise;

function loadTurnstileScript() {
  if (window.turnstile?.render) {
    return Promise.resolve(window.turnstile);
  }

  if (turnstileScriptPromise) {
    return turnstileScriptPromise;
  }

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = window.setTimeout(handleLoadFailure, SCRIPT_LOAD_TIMEOUT_MS);

    function clearLoadHandlers() {
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
    }

    function handleLoadFailure() {
      clearLoadHandlers();
      script.remove();
      reject(new Error("load-failed"));
    }

    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.turnstileScript = "true";
    script.onload = () => {
      if (!window.turnstile?.render) {
        handleLoadFailure();
        return;
      }

      clearLoadHandlers();
      resolve(window.turnstile);
    };
    script.onerror = handleLoadFailure;
    document.head.appendChild(script);
  }).catch((error) => {
    turnstileScriptPromise = undefined;
    throw error;
  });

  return turnstileScriptPromise;
}

function getTurnstileErrorMessage(errorCode) {
  if (errorCode === "network-error") {
    return "Không thể tải xác thực Cloudflare. Vui lòng kiểm tra mạng rồi thử lại.";
  }

  return "Xác thực Cloudflare đang gặp lỗi. Vui lòng thử lại.";
}

function getTurnstileSize() {
  // Cloudflare's flexible widget needs more horizontal space than this form has on phones.
  return window.matchMedia("(max-width: 639px)").matches ? "compact" : "flexible";
}

export default function TurnstileWidget({ siteKey, resetKey, onTokenChange, onError }) {
  const containerRef = useRef(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const onErrorRef = useRef(onError);
  const [widgetSize, setWidgetSize] = useState(getTurnstileSize);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 639px)");
    const handleChange = () => setWidgetSize(mediaQuery.matches ? "compact" : "flexible");

    handleChange();

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleChange);
      return () => mediaQuery.removeEventListener("change", handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
    onErrorRef.current = onError;
  }, [onError, onTokenChange]);

  useEffect(() => {
    let cancelled = false;
    let widgetId = null;

    async function renderWidget() {
      if (!siteKey || !containerRef.current) {
        return;
      }

      onTokenChangeRef.current("");

      try {
        const turnstile = await loadTurnstileScript();

        if (cancelled || !turnstile || !containerRef.current) {
          return;
        }

        widgetId = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action: "booking",
          theme: "light",
          size: widgetSize,
          callback: (token) => {
            if (cancelled) return;
            onErrorRef.current("");
            onTokenChangeRef.current(token ?? "");
          },
          "expired-callback": () => {
            if (cancelled) return;
            onTokenChangeRef.current("");
            onErrorRef.current("Phiên xác thực Cloudflare đã hết hạn. Vui lòng xác thực lại.");
          },
          "error-callback": (errorCode) => {
            if (cancelled) return;
            onTokenChangeRef.current("");
            onErrorRef.current(getTurnstileErrorMessage(errorCode));
          }
        });
      } catch {
        if (!cancelled) {
          onTokenChangeRef.current("");
          onErrorRef.current("Không thể tải xác thực Cloudflare. Vui lòng thử lại.");
        }
      }
    }

    renderWidget();

    return () => {
      cancelled = true;

      if (widgetId !== null) {
        window.turnstile?.remove?.(widgetId);
      }
    };
  }, [siteKey, widgetSize, resetKey]);

  return (
    <div
      ref={containerRef}
      className={`turnstile-widget turnstile-widget--${widgetSize} min-h-[68px]`}
    />
  );
}
