import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import BookingSection from "./BookingSection";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.querySelector('script[data-turnstile-script="true"]')?.remove();
});

const formData = {
  customerName: "",
  phoneNumber: "",
  tripDate: "",
  passengerCount: "",
  pickupLocation: "",
  dropoffLocation: "",
  note: "",
  website: ""
};

const idleBookingProps = {
  sectionRef: null,
  hotline: "0979860498",
  formData,
  submitState: { loading: false, message: "", error: "" },
  captchaState: {
    initialized: false,
    loading: false,
    proofLoading: false,
    token: "",
    proofNonce: ""
  },
  turnstileState: { enabled: false, token: "" },
  handleTurnstileTokenChange: vi.fn(),
  handleTurnstileError: vi.fn(),
  handleCaptchaRetry: vi.fn(),
  handleChange: vi.fn(),
  handleSubmit: vi.fn()
};

function renderBookingSection(onBookingIntent) {
  render(<BookingSection {...idleBookingProps} onBookingIntent={onBookingIntent} />);
}

describe("BookingSection", () => {
  it("prepares booking verification only after the visitor interacts with the form", () => {
    const onBookingIntent = vi.fn();
    renderBookingSection(onBookingIntent);

    const submitButton = screen.getByRole("button", { name: "Gửi lịch xe" });
    expect(submitButton.disabled).toBe(true);
    expect(onBookingIntent).not.toHaveBeenCalled();

    fireEvent.focus(screen.getByRole("textbox", { name: "Họ và tên" }));

    expect(onBookingIntent).toHaveBeenCalledTimes(1);
  });

  it("limits public booking fields before they reach the API", () => {
    renderBookingSection(vi.fn());

    expect(screen.getByRole("textbox", { name: "Họ và tên" }).maxLength).toBe(100);
    expect(screen.getByRole("textbox", { name: "Số điện thoại" }).maxLength).toBe(20);
    expect(screen.getByRole("spinbutton", { name: "Số người" }).max).toBe("200");
    expect(screen.getByRole("textbox", { name: "Điểm đón" }).maxLength).toBe(200);
    expect(screen.getByRole("textbox", { name: "Điểm đến" }).maxLength).toBe(200);
    expect(screen.getByRole("combobox", { name: "Mẫu xe mong muốn" }).required).toBe(false);
    expect(screen.getByRole("textbox", { name: "Ghi chú" }).maxLength).toBe(2000);
  });

  it("explains a failed Turnstile load and retries without clearing booking fields", async () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn()
    }));

    function BookingWithVerification() {
      const [turnstileState, setTurnstileState] = useState({
        enabled: true,
        siteKey: "example-site-key",
        token: "",
        resetKey: 0,
        error: ""
      });

      return (
        <BookingSection
          {...idleBookingProps}
          formData={{ ...formData, customerName: "Khách thử đặt xe" }}
          captchaState={{ ...idleBookingProps.captchaState, initialized: true, token: "captcha", proofNonce: "proof" }}
          turnstileState={turnstileState}
          handleTurnstileTokenChange={(token) => setTurnstileState((state) => ({ ...state, token }))}
          handleTurnstileError={(error) => setTurnstileState((state) => ({ ...state, error }))}
          handleCaptchaRetry={() => setTurnstileState((state) => ({ ...state, error: "", resetKey: state.resetKey + 1 }))}
        />
      );
    }

    render(<BookingWithVerification />);
    const turnstileScript = () => document.querySelector('script[data-turnstile-script="true"]');
    const firstScript = turnstileScript();
    fireEvent.error(firstScript);

    expect((await screen.findByRole("alert")).textContent).toContain("Không thể tải xác thực Cloudflare");
    expect(screen.getByRole("button", { name: "Gửi lịch xe" }).disabled).toBe(true);
    expect(firstScript.isConnected).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Thử xác thực lại" }));
    const secondScript = turnstileScript();
    expect(secondScript).toBeTruthy();
    expect(secondScript).not.toBe(firstScript);
    expect(screen.getByRole("textbox", { name: "Họ và tên" }).value).toBe("Khách thử đặt xe");

    const renderWidget = vi.fn(() => "widget");
    vi.stubGlobal("turnstile", { render: renderWidget, remove: vi.fn() });
    fireEvent.load(secondScript);
    await waitFor(() => expect(renderWidget).toHaveBeenCalledTimes(1));
    act(() => renderWidget.mock.calls[0][1].callback("example-token"));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Gửi lịch xe" }).disabled).toBe(false);
  });
});
