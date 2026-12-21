import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import App from "../App";
import HomePage, { orderShowcaseVehicles } from "./HomePage";
import VehicleDetailPage from "./VehicleDetailPage";
import { SECTION_NAVIGATION_EVENT } from "../utils/sectionNavigation";
import {
  createBookingRequest,
  fetchBookingCaptcha,
  fetchServices,
  fetchSiteSettings,
  fetchVehicleBySlug,
  fetchVehicleCategories
} from "../services/api";

vi.mock("../services/api", () => ({
  createBookingRequest: vi.fn(),
  fetchBookingCaptcha: vi.fn(),
  fetchServices: vi.fn(),
  fetchSiteSettings: vi.fn(),
  fetchVehicleBySlug: vi.fn(),
  fetchVehicleCategories: vi.fn(),
  resolveAssetUrl: (path) => path ?? ""
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("HomePage booking verification", () => {
  let intersectionCallback;

  beforeEach(() => {
    fetchSiteSettings.mockResolvedValue([]);
    fetchServices.mockResolvedValue([]);
    fetchVehicleCategories.mockResolvedValue([]);
    fetchBookingCaptcha.mockResolvedValue({
      prompt: "1 + 1",
      token: "token",
      proofOfWork: { challenge: "", difficulty: 0 },
      turnstile: { enabled: false, siteKey: "" }
    });

    window.IntersectionObserver = vi.fn(function IntersectionObserver(callback) {
      intersectionCallback = callback;
      this.observe = vi.fn();
      this.disconnect = vi.fn();
    });
  });

  it("does not request captcha until the booking section approaches the viewport", async () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    await waitFor(() => expect(fetchSiteSettings).toHaveBeenCalledTimes(1));
    expect(fetchServices).toHaveBeenCalledTimes(1);
    expect(fetchVehicleCategories).toHaveBeenCalledTimes(1);
    expect(fetchBookingCaptcha).not.toHaveBeenCalled();

    act(() => {
      intersectionCallback([{ isIntersecting: true }]);
    });

    await waitFor(() => expect(fetchBookingCaptcha).toHaveBeenCalledTimes(1));
  });
});

describe("Booking from a vehicle detail page", () => {
  const vehicle = {
    id: "vehicle-1",
    slug: "vinfat-lux-a2-0",
    name: "VinFast Lux A2.0",
    seatCount: 4,
    images: []
  };
  const alternativeVehicle = {
    id: "vehicle-2",
    slug: "santafe",
    name: "Hyundai Santa Fe",
    seatCount: 7,
    images: []
  };

  beforeEach(() => {
    vi.stubGlobal("crypto", webcrypto);
    createBookingRequest.mockReset().mockResolvedValue({});
    fetchSiteSettings.mockResolvedValue([]);
    fetchServices.mockResolvedValue([]);
    fetchVehicleBySlug.mockResolvedValue(vehicle);
    fetchVehicleCategories.mockResolvedValue([
      { id: "category-1", name: "Xe 4–7 chỗ", vehicles: [vehicle, alternativeVehicle] }
    ]);
    fetchBookingCaptcha.mockResolvedValue({
      prompt: "1 + 1",
      token: `${window.btoa(JSON.stringify({ left: 1, right: 1 }))}.test`,
      proofOfWork: { challenge: "test", difficulty: 1 },
      turnstile: { enabled: false, siteKey: "" }
    });
  });

  function renderBookingRoutes(path) {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/xe/:slug" element={<VehicleDetailPage />} />
        </Routes>
      </MemoryRouter>
    );
  }

  function fillBookingTrip() {
    const nameField = screen.getByRole("textbox", { name: "Họ và tên" });
    fireEvent.focus(nameField);
    fireEvent.change(nameField, { target: { value: "Khách kiểm thử" } });
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "0900000000" } });
    fireEvent.change(screen.getByLabelText("Ngày đi"), { target: { value: "2099-12-31" } });
    fireEvent.change(screen.getByLabelText("Số người"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Điểm đón"), { target: { value: "Thanh Hóa" } });
    fireEvent.change(screen.getByLabelText("Điểm đến"), { target: { value: "Hà Nội" } });
  }

  it("keeps the vehicle page available when site settings return a 404", async () => {
    fetchSiteSettings.mockRejectedValueOnce(
      Object.assign(new Error("Không thể tải cấu hình website."), { statusCode: 404 })
    );

    renderBookingRoutes(`/xe/${vehicle.slug}`);

    expect(await screen.findByRole("heading", { name: vehicle.name, level: 1 })).toBeTruthy();
    expect(screen.queryByText("Dòng xe này hiện không còn hiển thị")).toBeNull();
  });

  it.each([
    ["keeps", vehicle.slug],
    ["changes", alternativeVehicle.slug],
    ["clears", ""]
  ])("preserves the note when the customer %s their vehicle selection", async (_action, model) => {
    renderBookingRoutes(`/xe/${vehicle.slug}`);
    const detail = within(screen.getByRole("main"));
    const bookingLink = await detail.findByRole("link", { name: "Đặt lịch", exact: true });
    expect(bookingLink.getAttribute("href")).toBe(`/?xe=${vehicle.slug}#booking`);
    for (const link of screen.getAllByRole("link", { name: "Đặt lịch" })) {
      expect(link.getAttribute("href")).toBe(`/?xe=${vehicle.slug}#booking`);
    }
    fireEvent.click(bookingLink);

    const select = screen.getByRole("combobox", { name: "Mẫu xe mong muốn" });
    const noteField = screen.getByRole("textbox", { name: "Ghi chú" });
    await waitFor(() => expect(select.value).toBe(vehicle.slug));
    expect(noteField.value).toBe("");
    expect(noteField.maxLength).toBe(2000);
    fireEvent.change(select, { target: { value: model } });
    fireEvent.change(noteField, { target: { value: "Đón lúc 7 giờ" } });

    fillBookingTrip();

    const submit = await screen.findByRole("button", { name: "Gửi lịch xe" });
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);

    await waitFor(() => expect(createBookingRequest).toHaveBeenCalledWith(expect.objectContaining({
      note: "Đón lúc 7 giờ", requestedVehicleSlug: model || undefined
    })));
    await screen.findByText("Yêu cầu đã được gửi. Chúng tôi sẽ liên hệ sớm.");
    expect(noteField.value).toBe("");
  });

  it("shows the booking failure and preserves the draft while verification refreshes", async () => {
    fetchBookingCaptcha.mockClear();
    createBookingRequest.mockRejectedValueOnce(new Error("Không thể gửi yêu cầu lúc này."));
    renderBookingRoutes(`/?xe=${vehicle.slug}#booking`);

    const select = screen.getByRole("combobox", { name: "Mẫu xe mong muốn" });
    await waitFor(() => expect(select.value).toBe(vehicle.slug));
    const noteField = screen.getByRole("textbox", { name: "Ghi chú" });
    fireEvent.change(noteField, { target: { value: "Đón lúc 7 giờ" } });
    fillBookingTrip();

    const submit = screen.getByRole("button", { name: /Gửi lịch xe|Đang chuẩn bị/ });
    await waitFor(() => expect(submit.disabled).toBe(false));
    expect(fetchBookingCaptcha).toHaveBeenCalledTimes(1);
    fetchBookingCaptcha.mockReturnValueOnce(new Promise(() => {}));
    fireEvent.click(submit);

    expect((await screen.findByRole("alert")).textContent).toBe("Không thể gửi yêu cầu lúc này.");
    expect(fetchBookingCaptcha).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Đang gửi..." })).toBeNull();
    expect(screen.getByRole("button", { name: "Đang chuẩn bị..." }).disabled).toBe(true);
    expect(select.value).toBe(vehicle.slug);
    expect(noteField.value).toBe("Đón lúc 7 giờ");
    expect(screen.getByLabelText("Điểm đến").value).toBe("Hà Nội");
    expect(screen.getByLabelText("Số điện thoại").value).toBe("0900000000");
  });

  it("refreshes expired verification and sends the booking from the same click", async () => {
    fetchBookingCaptcha.mockClear();
    renderBookingRoutes(`/?xe=${vehicle.slug}#booking`);
    fillBookingTrip();
    const noteField = screen.getByRole("textbox", { name: "Ghi chú" });
    fireEvent.change(noteField, { target: { value: "Đón lúc 7 giờ" } });
    const submit = await screen.findByRole("button", { name: "Gửi lịch xe" });
    expect(submit.disabled).toBe(false);

    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 11 * 60 * 1000);
    let resolveVerification;
    fetchBookingCaptcha.mockReturnValueOnce(new Promise((resolve) => { resolveVerification = resolve; }));
    fireEvent.click(submit);
    fireEvent.submit(screen.getByRole("form", { name: "Đặt lịch xe" }));

    expect(fetchBookingCaptcha).toHaveBeenCalledTimes(2);
    expect(createBookingRequest).not.toHaveBeenCalled();
    expect(noteField.value).toBe("Đón lúc 7 giờ");

    const freshToken = `${window.btoa(JSON.stringify({ left: 1, right: 2 }))}.fresh`;
    await act(async () => {
      resolveVerification({
        token: freshToken,
        expiresInMs: 600_000,
        proofOfWork: { challenge: "fresh-test", difficulty: 1 }
      });
    });

    await screen.findByText("Yêu cầu đã được gửi. Chúng tôi sẽ liên hệ sớm.");
    expect(createBookingRequest).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      bookingCaptchaToken: freshToken,
      requestedVehicleSlug: vehicle.slug,
      note: "Đón lúc 7 giờ"
    }));
  });

  it("leaves the vehicle unselected for an unknown booking URL", async () => {
    renderBookingRoutes("/?xe=unknown#booking");
    await screen.findByRole("heading", { name: vehicle.name });
    expect(screen.getByRole("combobox", { name: "Mẫu xe mong muốn" }).value).toBe("");
    expect(screen.getByRole("textbox", { name: "Ghi chú" }).value).toBe("");
  });

  it("scrolls to the booking section once the homepage data is ready", async () => {
    let resolveCategories;
    fetchVehicleCategories.mockReturnValue(new Promise((resolve) => {
      resolveCategories = resolve;
    }));

    const previousUrl = window.location.href;
    const previousState = window.history.state;
    window.history.replaceState(null, "", `/xe/${vehicle.slug}`);
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const view = render(<App />);

    try {
      await screen.findByRole("heading", { name: vehicle.name, level: 1 });
      const bookingLink = within(screen.getByRole("main"))
        .getByRole("link", { name: "Đặt lịch", exact: true });
      scrollTo.mockClear();
      fireEvent.click(bookingLink);

      const select = screen.getByRole("combobox", { name: "Mẫu xe mong muốn" });
      const bookingSection = select.closest("#booking");
      const measureSection = vi.spyOn(bookingSection, "getBoundingClientRect")
        .mockReturnValue({ top: 2100, height: 900 });
      vi.spyOn(document.querySelector("header"), "getBoundingClientRect")
        .mockReturnValue({ bottom: 90, height: 90 });

      await act(async () => {
        await new Promise((resolve) => {
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
          });
        });
      });
      expect(scrollTo).not.toHaveBeenCalled();

      measureSection.mockReturnValue({ top: 2420, height: 900 });
      await act(async () => {
        resolveCategories([{ id: "category-1", name: "Xe 4 chỗ", vehicles: [vehicle] }]);
      });
      await waitFor(() => expect(scrollTo).toHaveBeenCalledExactlyOnceWith({
        top: 2330,
        behavior: "instant"
      }));
      expect(select.value).toBe(vehicle.slug);
    } finally {
      view.unmount();
      window.history.replaceState(previousState, "", previousUrl);
    }
  });
});

describe("HomePage vehicle showcase", () => {
  const vinfast = {
    id: "vinfast",
    slug: "vinfat-lux-a2-0",
    name: "VinFast Lux A2.0",
    seatCount: 4,
    images: [{ id: "vinfast-1", imageUrl: "/image/vinfast.webp" }]
  };
  const santafe = {
    id: "santafe",
    slug: "santafe",
    name: "Hyundai Santa Fe",
    seatCount: 7,
    shortDescription: "Xe 7 chỗ dành cho gia đình và công tác.",
    images: [
      { id: "santafe-1", imageUrl: "/image/santafe.webp", altText: "Ảnh trước xe Santa Fe" },
      { id: "santafe-2", imageUrl: "/image/santafe-side.webp", altText: "Ảnh bên hông xe Santa Fe" }
    ]
  };

  function mockShowcaseData() {
    fetchSiteSettings.mockResolvedValue([]);
    fetchServices.mockResolvedValue([]);
    fetchVehicleBySlug.mockResolvedValue(santafe);
    fetchVehicleCategories.mockResolvedValue([
      { id: "category-1", name: "Xe 4–7 chỗ", vehicles: [vinfast, santafe] }
    ]);
  }

  function renderShowcaseRoutes(path) {
    mockShowcaseData();
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/xe/:slug" element={<VehicleDetailPage />} />
        </Routes>
      </MemoryRouter>
    );
  }

  it("shows the loaded fleet while settings are pending and services fail", async () => {
    fetchSiteSettings.mockReturnValueOnce(new Promise(() => {}));
    fetchServices.mockRejectedValueOnce(new Error("Không thể tải dịch vụ."));

    renderShowcaseRoutes("/");

    expect(await screen.findByRole("article", { name: vinfast.name })).toBeTruthy();
    const services = within(document.getElementById("dich-vu"));
    expect(services.getByText("Không thể tải dịch vụ.")).toBeTruthy();
    expect(services.getByRole("heading", { name: "Thuê xe du lịch" })).toBeTruthy();
  });

  it("keeps custom services available and reports a failed fleet request separately", async () => {
    fetchServices.mockResolvedValueOnce([{ slug: "xe-cong-ty", title: "Chuyến xe theo lịch công ty" }]);
    fetchVehicleCategories.mockRejectedValueOnce(new Error("Fleet request failed."));

    renderShowcaseRoutes("/");

    expect(await screen.findByText("Không thể tải danh sách xe lúc này.")).toBeTruthy();
    const services = within(document.getElementById("dich-vu"));
    expect(services.getByRole("heading", { name: "Chuyến xe theo lịch công ty" })).toBeTruthy();
    expect(services.queryByText("Không thể tải danh sách xe lúc này.")).toBeNull();
  });

  it("shows vehicle information, a gallery and trip guidance together on the homepage", async () => {
    renderShowcaseRoutes("/");

    const showcase = within(document.getElementById("showcase-xe"));
    const vinfastDetails = within(await showcase.findByRole("article", { name: vinfast.name }));
    expect(vinfastDetails.getByRole("heading", { name: vinfast.name })).toBeTruthy();
    const vinfastFit = within(vinfastDetails.getByRole("region", { name: "Chuyến đi phù hợp" }));
    expect(vinfastFit.getByText("Đưa đón đối tác và khách riêng")).toBeTruthy();
    expect(vinfastFit.getByText("Đi công tác nhiều điểm")).toBeTruthy();
    const vinfastPriority = within(vinfastDetails.getByRole("region", { name: "Ưu điểm khi chọn xe" }));
    expect(vinfastPriority.getByText("Không gian riêng cho nhóm ít người")).toBeTruthy();
    expect(vinfastPriority.getByText("Đi theo lịch đã hẹn")).toBeTruthy();
    const vinfastSelector = showcase.getByRole("button", {
      name: "VinFast Lux A2.0 Xe 4–7 chỗ · 4 chỗ",
      pressed: true
    });
    const santafeSelector = showcase.getByRole("button", {
      name: "Hyundai Santa Fe Xe 4–7 chỗ · 7 chỗ",
      pressed: false
    });
    expect(vinfastSelector.compareDocumentPosition(santafeSelector) & window.Node.DOCUMENT_POSITION_FOLLOWING)
      .toBeTruthy();
    fireEvent.click(santafeSelector);
    expect(vinfastSelector.getAttribute("aria-pressed")).toBe("false");
    expect(santafeSelector.getAttribute("aria-pressed")).toBe("true");
    const card = showcase.getByRole("article", { name: santafe.name });
    const detailFrame = card.querySelector(".vehicle-detail-content");
    expect(detailFrame).toBeTruthy();
    const preview = within(detailFrame);
    expect(preview.getByRole("heading", { name: santafe.name })).toBeTruthy();
    expect(preview.getByText("Xe 4–7 chỗ")).toBeTruthy();
    expect(preview.getByText("7 chỗ")).toBeTruthy();
    expect(preview.getByText(santafe.shortDescription)).toBeTruthy();
    const santaFeFit = within(preview.getByRole("region", { name: "Chuyến đi phù hợp" }));
    expect(santaFeFit.getByText("Hợp với gia đình muốn đi cùng nhau theo lịch riêng."))
      .toBeTruthy();
    expect(santaFeFit.getByText("Chuyến đi gia đình")).toBeTruthy();
    expect(santaFeFit.getByText("Đón, tiễn sân bay")).toBeTruthy();
    expect(santaFeFit.getByText("Đi nghỉ cuối tuần, về quê hoặc thăm người thân theo giờ khởi hành của cả nhà."))
      .toBeTruthy();
    const santaFePriority = within(preview.getByRole("region", { name: "Ưu điểm khi chọn xe" }));
    expect(santaFePriority.getByText("Thêm chỗ ngồi cho gia đình so với xe sedan 4 chỗ."))
      .toBeTruthy();
    expect(santaFePriority.getByText("Cân đối chỗ để hành lý")).toBeTruthy();
    expect(santaFePriority.getByText("Chủ động điểm dừng")).toBeTruthy();
    expect(santaFePriority.getByText("Có thể hẹn trước những điểm cả nhà cần ghé hoặc nghỉ trên đường."))
      .toBeTruthy();
    expect(preview.queryByText("Dòng xe này hợp với kiểu chuyến nào")).toBeNull();
    expect(preview.queryByText("Đưa đón đối tác và khách riêng")).toBeNull();
    expect(preview.getByRole("link", { name: "Gọi tư vấn", exact: true }).getAttribute("href")).toMatch(/^tel:/);
    expect(showcase.queryByText("Cần chốt xe nhanh?")).toBeNull();
    expect(showcase.queryByRole("link", { name: "Gửi yêu cầu liên hệ", exact: true })).toBeNull();
    expect(showcase.queryByRole("link", { name: "Mở trang chi tiết", exact: true })).toBeNull();

    const sidePhoto = preview.getByRole("button", { name: "Chọn ảnh 2: Ảnh bên hông xe Santa Fe" });
    fireEvent.click(sidePhoto);
    expect(sidePhoto.getAttribute("aria-pressed")).toBe("true");
    expect(detailFrame.querySelector(".vehicle-stage-image").getAttribute("src")).toBe("/image/santafe-side.webp");
    expect(preview.queryByRole("button", { name: "Phóng to ảnh", exact: true })).toBeNull();
    fireEvent.click(preview.getByRole("button", { name: `Xem bộ ảnh ${santafe.name}`, exact: true }));

    const dialog = await screen.findByRole("dialog", { name: `Bộ ảnh ${santafe.name}` });
    expect(dialog.querySelector(".vehicle-stage-lightbox img").getAttribute("src")).toBe("/image/santafe-side.webp");
    fireEvent.click(within(dialog).getByRole("button", { name: "Đóng bộ ảnh" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the fleet gallery from the image without a separate gallery button", async () => {
    renderShowcaseRoutes("/");

    const fleet = within(document.getElementById("doi-xe"));
    const imageButton = await fleet.findByRole("button", { name: "Mở bộ ảnh Xe 4–7 chỗ", exact: true });
    expect(fleet.queryByRole("button", { name: "Xem ảnh xe", exact: true })).toBeNull();
    fireEvent.click(imageButton);

    expect(await screen.findByRole("dialog", { name: "Bộ ảnh Xe 4–7 chỗ" })).toBeTruthy();
  });

  it("requests a scroll to the chosen vehicle when the layout is stacked", async () => {
    let isStacked = true;
    vi.stubGlobal("matchMedia", (query) => ({
      matches: isStacked && query === "(max-width: 1023px)"
    }));
    const navigateToSection = vi.fn();
    window.addEventListener(SECTION_NAVIGATION_EVENT, navigateToSection);

    try {
      renderShowcaseRoutes("/");
      fireEvent.click(await screen.findByRole("button", { name: /Hyundai Santa Fe/ }));
      expect(navigateToSection).toHaveBeenCalledOnce();
      expect(navigateToSection.mock.calls[0][0].detail.hash).toBe("#showcase-vehicle-preview");
      expect(screen.getByRole("article", { name: santafe.name })).toBeTruthy();

      isStacked = false;
      fireEvent.click(screen.getByRole("button", { name: /VinFast Lux A2.0/ }));
      expect(navigateToSection).toHaveBeenCalledOnce();
      expect(screen.getByRole("article", { name: vinfast.name })).toBeTruthy();
    } finally {
      window.removeEventListener(SECTION_NAVIGATION_EVENT, navigateToSection);
    }
  });

  it("follows the selected model in the sticky shortcut and suggests without forcing a change", async () => {
    renderShowcaseRoutes("/");
    const showcase = within(document.getElementById("showcase-xe"));
    fireEvent.click(await showcase.findByRole("button", { name: /Hyundai Santa Fe/ }));
    const sticky = screen.getAllByRole("link", { name: "Đặt lịch" }).find((el) => !el.closest("main, header"));
    fireEvent.click(sticky);
    fireEvent.click(showcase.getByRole("button", { name: /VinFast Lux/ }));
    expect(sticky.getAttribute("href")).toBe("/?xe=vinfat-lux-a2-0#booking");
    fireEvent.click(sticky);
    const select = screen.getByRole("combobox", { name: "Mẫu xe mong muốn" });
    fireEvent.change(screen.getByLabelText("Số người"), { target: { value: "6" } });
    expect(screen.getByText(/tham khảo Hyundai Santa Fe/)).toBeTruthy();
    expect(select.value).toBe(vinfast.slug);
    fireEvent.change(select, { target: { value: "" } });
    expect(screen.queryByText(/tham khảo Hyundai Santa Fe/)).toBeNull();
    expect(sticky.getAttribute("href")).toBe("/#booking");
  });

  it("updates the requested vehicle without discarding the booking draft", async () => {
    renderShowcaseRoutes("/");

    const showcase = within(document.getElementById("showcase-xe"));
    fireEvent.click(await showcase.findByRole("button", { name: /Hyundai Santa Fe/ }));
    const preview = within(showcase.getByRole("article", { name: santafe.name }));
    const bookingLink = preview.getByRole("link", { name: "Đặt lịch", exact: true });
    expect(bookingLink.getAttribute("href")).toBe("/?xe=santafe#booking");
    fireEvent.click(bookingLink);

    const select = screen.getByRole("combobox", { name: "Mẫu xe mong muốn" });
    const noteField = screen.getByRole("textbox", { name: "Ghi chú" });
    const pickupField = screen.getByRole("textbox", { name: "Điểm đón" });
    expect(select.value).toBe(santafe.slug);
    fireEvent.change(noteField, { target: { value: "Đón lúc 7 giờ" } });
    fireEvent.change(pickupField, { target: { value: "Thanh Hóa" } });

    fireEvent.click(showcase.getByRole("button", { name: /VinFast Lux A2.0/ }));
    const nextPreview = within(showcase.getByRole("article", { name: vinfast.name }));
    fireEvent.click(nextPreview.getByRole("link", { name: "Đặt lịch", exact: true }));

    expect(select.value).toBe(vinfast.slug);
    expect(noteField.value).toBe("Đón lúc 7 giờ");
    expect(pickupField.value).toBe("Thanh Hóa");

    fireEvent.change(select, { target: { value: santafe.slug } });
    const stickyBookingLink = screen.getAllByRole("link", { name: "Đặt lịch", exact: true })
      .find((link) => !link.closest("header, main"));
    fireEvent.click(stickyBookingLink);
    expect(select.value).toBe(santafe.slug);

    fireEvent.click(nextPreview.getByRole("link", { name: "Đặt lịch", exact: true }));
    expect(select.value).toBe(vinfast.slug);
    expect(noteField.value).toBe("Đón lúc 7 giờ");
  });

  it("returns to the matching vehicle after opening a detail URL directly", async () => {
    mockShowcaseData();
    const previousUrl = window.location.href;
    const previousState = window.history.state;
    window.history.replaceState(null, "", "/xe/santafe");
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const view = render(<App />);

    try {
      expect(await screen.findByRole("heading", { name: santafe.name, level: 1 })).toBeTruthy();
      expect(document.title).toBe("Hyundai Santa Fe 7 chỗ | Nhà xe Định Dung");
      const details = within(screen.getByRole("main"));
      expect(within(details.getByRole("region", { name: "Chuyến đi phù hợp" })).getByText("Chuyến đi gia đình"))
        .toBeTruthy();
      expect(within(details.getByRole("region", { name: "Ưu điểm khi chọn xe" })).getByText("Chủ động điểm dừng"))
        .toBeTruthy();
      expect(details.queryByText("Dòng xe này hợp với kiểu chuyến nào")).toBeNull();
      expect(details.queryByRole("button", { name: "Phóng to ảnh", exact: true })).toBeNull();
      expect(details.getByRole("link", { name: "Đặt lịch", exact: true }).getAttribute("href"))
        .toBe("/?xe=santafe#booking");
      expect(details.queryByText("Cần chốt xe nhanh?")).toBeNull();
      expect(details.queryByRole("link", { name: "Gửi yêu cầu liên hệ", exact: true })).toBeNull();
      fireEvent.click(details.getByRole("link", { name: "Quay lại trang trước" }));

      const showcase = within(document.getElementById("showcase-xe"));
      const preview = await showcase.findByRole("article", { name: santafe.name });
      expect(within(preview).getByRole("heading", { name: santafe.name })).toBeTruthy();
      expect(window.location.hash).toBe("#showcase-xe");
      expect(showcase.getByRole("button", { name: /Hyundai Santa Fe/, pressed: true })).toBeTruthy();
      await waitFor(() => expect(document.activeElement).toBe(preview));
      expect(screen.getByRole("combobox", { name: "Mẫu xe mong muốn" }).value).toBe("");
    } finally {
      view.unmount();
      window.history.replaceState(previousState, "", previousUrl);
    }
  });

  it("shows VinFast first, Santa Fe second, and preserves the remaining order", () => {
    const vehicles = [
      { slug: "huyndai-county" },
      { slug: "santafe" },
      { slug: "huyndai-solati" },
      { slug: "vinfat-lux-a2-0" },
      { slug: "huyndai-universe" },
      { slug: "thaco-evergreen" }
    ];

    expect(orderShowcaseVehicles(vehicles).map((vehicle) => vehicle.slug)).toEqual([
      "vinfat-lux-a2-0",
      "santafe",
      "huyndai-county",
      "huyndai-solati",
      "thaco-evergreen",
      "huyndai-universe"
    ]);
  });
});
