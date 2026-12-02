const API_URL = import.meta.env.VITE_API_URL ?? "/api";
const API_BASE_URL = API_URL.replace(/\/api\/?$/, "");

const BOOKING_CAPTCHA_TIMEOUT_MS = 10000;
const BOOKING_SUBMIT_TIMEOUT_MS = 15_000;

async function readJsonResponse(response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new Error("API trả về dữ liệu không hợp lệ. Hãy kiểm tra lại cấu hình /api và reverse proxy.");
  }
}

export function resolveAssetUrl(path) {
  if (!path) {
    return "";
  }

  if (/^https?:\/\//.test(path)) {
    return path;
  }

  if (path.startsWith("/")) {
    return path;
  }

  return `${API_BASE_URL}${path}`;
}

export async function fetchSiteSettings() {
  const response = await fetch(`${API_URL}/site-settings`, {
    cache: "no-store",
    headers: {
      Accept: "application/json"
    }
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(data?.message ?? "Không thể tải cấu hình website.");
  }

  return data;
}

export async function fetchServices() {
  const response = await fetch(`${API_URL}/services`, {
    cache: "no-store",
    headers: {
      Accept: "application/json"
    }
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(data?.message ?? "Không thể tải dịch vụ.");
  }

  return data;
}

export async function fetchVehicleCategories() {
  const response = await fetch(`${API_URL}/vehicle-categories`, {
    cache: "no-store",
    headers: {
      Accept: "application/json"
    }
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    throw new Error(data?.message ?? "Không thể tải danh sách xe.");
  }

  return data;
}

export async function fetchVehicleBySlug(slug) {
  const response = await fetch(`${API_URL}/vehicles/${slug}`, {
    cache: "no-store",
    headers: {
      Accept: "application/json"
    }
  });
  const data = await readJsonResponse(response);

  if (!response.ok) {
    const error = new Error(data?.message ?? "Không thể tải chi tiết xe.");
    error.statusCode = response.status;
    throw error;
  }

  return data;
}

export async function fetchBookingCaptcha() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BOOKING_CAPTCHA_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}/booking-captcha`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
      signal: controller.signal
    });
    const data = await readJsonResponse(response);

    if (!response.ok || typeof data?.token !== "string" || !data.token) {
      throw new Error(`Invalid booking verification response (${response.status})`);
    }

    return data;
  } catch (error) {
    const message = controller.signal.aborted
      ? "Quá thời gian chờ xác thực đặt xe. Vui lòng thử lại."
      : "Không thể tải xác thực đặt xe. Vui lòng thử lại.";
    throw new Error(message, { cause: error });
  } finally {
    clearTimeout(timeout);
  }
}

export async function createBookingRequest(payload) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BOOKING_SUBMIT_TIMEOUT_MS);
  let response;
  let data;

  try {
    response = await fetch(`${API_URL}/booking-requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    data = await readJsonResponse(response);
  } catch (error) {
    const message = controller.signal.aborted
      ? "Chưa nhận được xác nhận đặt xe. Bạn có thể bấm Gửi lịch xe để thử lại."
      : "Không nhận được phản hồi khi gửi lịch xe. Hãy kiểm tra kết nối rồi thử lại.";
    throw new Error(message, { cause: error });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    if (data?.message === "Invalid booking payload") {
      throw new Error("Vui lòng nhập đầy đủ thông tin liên hệ hợp lệ.");
    }
    if (response.status >= 500 && (!data?.message || data.message === "Internal server error")) {
      throw new Error("Chưa nhận được xác nhận đặt xe. Bạn có thể bấm Gửi lịch xe để thử lại.");
    }

    throw new Error(data?.message ?? "Không thể gửi yêu cầu lúc này.");
  }

  if (typeof data?.id !== "string" && data?.received !== true) {
    throw new Error("Chưa nhận được xác nhận đặt xe. Bạn có thể bấm Gửi lịch xe để thử lại.");
  }

  return data;
}
