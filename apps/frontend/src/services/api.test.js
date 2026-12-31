import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchBookingCaptcha, fetchVehicleBySlug, fetchVehicleCategories } from "./api";

describe("public catalogue", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shares only in-flight requests and leaves cache freshness to the browser", async () => {
    const request = vi.fn(async () => ({ ok: true, text: async () => "[]" }));
    vi.stubGlobal("fetch", request);
    await Promise.all([fetchVehicleCategories(), fetchVehicleCategories()]);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][1].cache).toBeUndefined();
    await fetchVehicleCategories();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not retain errors or mix different vehicles", async () => {
    const request = vi.fn().mockResolvedValueOnce({ ok: false, status: 404, text: async () => "{}" })
      .mockResolvedValue({ ok: true, text: async () => '{"id":"car"}' });
    vi.stubGlobal("fetch", request);
    await expect(fetchVehicleBySlug("one")).rejects.toMatchObject({ status: 404 });
    await Promise.all([fetchVehicleBySlug("one"), fetchVehicleBySlug("two")]);
    expect(request).toHaveBeenCalledTimes(3);
  });
});

function waitForAbort(signal) {
  return new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

describe("fetchBookingCaptcha", () => {
  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each(["headers", "body"])("times out if the response %s stall", async (pendingPart) => {
    const fetchMock = vi.fn(async (_url, { signal }) => (
      pendingPart === "headers"
        ? waitForAbort(signal)
        : { ok: true, text: () => waitForAbort(signal) }
    ));
    vi.stubGlobal("fetch", fetchMock);

    const result = expect(fetchBookingCaptcha()).rejects.toThrow(
      "Quá thời gian chờ xác thực đặt xe. Vui lòng thử lại."
    );
    const { signal } = fetchMock.mock.calls[0][1];
    await vi.advanceTimersByTimeAsync(9999);
    expect(signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the deadline after a successful response", async () => {
    const response = { token: "test-token" };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify(response)
    }));

    await expect(fetchBookingCaptcha()).resolves.toEqual(response);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects a successful response without a usable challenge token", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify({ token: "" })
    }));

    await expect(fetchBookingCaptcha()).rejects.toThrow();
    expect(vi.getTimerCount()).toBe(0);
  });
});
