import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchBookingCaptcha } from "./api";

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
