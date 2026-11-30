import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import VehicleShowcaseSection from "./VehicleShowcaseSection";

afterEach(cleanup);

it("keeps the vehicle preview buttons without standalone detail links", () => {
  const vehicles = [
    { id: "1", slug: "vinfat-lux-a2-0", name: "VinFast Lux A2.0", seatCount: 4 },
    { id: "2", slug: "santafe", name: "Hyundai Santa Fe", seatCount: 7 }
  ];
  const setSelectedVehicleSlug = vi.fn();

  render(
    <MemoryRouter>
      <VehicleShowcaseSection
        flattenedVehicles={vehicles}
        setSelectedVehicleSlug={setSelectedVehicleSlug}
        selectedVehicle={vehicles[0]}
        selectedVehicleGallery={[]}
        selectedImageUrl=""
        setSelectedImageUrl={vi.fn()}
      />
    </MemoryRouter>
  );

  expect(screen.queryByRole("link", { name: /^Trang xe\b/ })).toBeNull();
  expect(screen.getByRole("button", { name: "VinFast Lux A2.0 4 chỗ", pressed: true })).toBeTruthy();

  const alternatePreview = screen.getByRole("button", { name: "Hyundai Santa Fe 7 chỗ", pressed: false });
  fireEvent.click(alternatePreview);
  expect(setSelectedVehicleSlug).toHaveBeenCalledExactlyOnceWith("santafe");
});
