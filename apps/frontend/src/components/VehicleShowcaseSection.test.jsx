import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import VehicleShowcaseSection from "./VehicleShowcaseSection";

afterEach(cleanup);

it("renders a detail link for every vehicle before any preview selection", () => {
  const vehicles = [
    { id: "1", slug: "vinfat-lux-a2-0", name: "VinFast Lux A2.0", seatCount: 4 },
    { id: "2", slug: "santafe", name: "Hyundai Santa Fe", seatCount: 7 }
  ];

  render(
    <MemoryRouter>
      <VehicleShowcaseSection
        flattenedVehicles={vehicles}
        setSelectedVehicleSlug={vi.fn()}
        selectedVehicle={vehicles[0]}
        selectedVehicleGallery={[]}
        selectedImageUrl=""
        setSelectedImageUrl={vi.fn()}
      />
    </MemoryRouter>
  );

  expect(screen.getAllByRole("link", { name: /^Trang xe / }).map((link) => link.getAttribute("href")))
    .toEqual(["/xe/vinfat-lux-a2-0", "/xe/santafe"]);
  expect(screen.getByRole("button", { name: /VinFast Lux A2.0 4 chỗ/, pressed: true })).toBeTruthy();
  expect(screen.getByRole("button", { name: /Hyundai Santa Fe 7 chỗ/, pressed: false })).toBeTruthy();
});
