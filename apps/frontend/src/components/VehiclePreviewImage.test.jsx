import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import VehiclePreviewImage from "./VehiclePreviewImage";

afterEach(cleanup);

describe("VehiclePreviewImage", () => {
  it("requests the managed preview and falls back to the original if it cannot load", () => {
    render(<VehiclePreviewImage src="/image/vehicles/car.webp" alt="Ảnh xe" size={240} />);
    const image = screen.getByRole("img", { name: "Ảnh xe" });
    expect(image.getAttribute("src")).toBe("/image/vehicles/previews-v1/240/car.webp.webp");

    fireEvent.error(image);
    expect(image.getAttribute("src")).toBe("/image/vehicles/car.webp");
    fireEvent.error(image);
    expect(image.getAttribute("src")).toBe("/image/vehicles/car.webp");
  });

  it("uses the larger variant for legacy managed uploads", () => {
    render(<VehiclePreviewImage src="/uploads/vehicles/car.jpg" alt="Ảnh xe" size={640} />);
    expect(screen.getByRole("img").getAttribute("src")).toBe("/image/vehicles/previews-v1/640/car.jpg.webp");
  });

  it.each([
    "https://cdn.example.com/image/vehicles/car.jpg",
    "/assets/stock.jpg",
    "/image/vehicles/animated.gif"
  ])("keeps the original URL for %s", (src) => {
    render(<VehiclePreviewImage src={src} alt="Ảnh xe" size={240} />);
    expect(screen.getByRole("img").getAttribute("src")).toBe(src);
  });
});
