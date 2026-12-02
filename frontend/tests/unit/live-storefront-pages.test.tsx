import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { StorefrontApp } from "../../storefront/src/StorefrontApp";

const branches = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    code: "HCM-Q1",
    name: "FlowerChain Quận 1",
    streetAddress: "12 Nguyễn Huệ",
    district: "Quận 1",
    city: "TP. Hồ Chí Minh",
    phone: "0900 000 001",
    latitude: 10.7744,
    longitude: 106.7037,
    operatingHours: "07:00-21:00",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    code: "HN-HK",
    name: "FlowerChain Hoàn Kiếm",
    streetAddress: "8 Tràng Tiền",
    district: "Hoàn Kiếm",
    city: "Hà Nội",
    phone: "0900 000 004",
    latitude: 21.0245,
    longitude: 105.8566,
    operatingHours: "07:30-21:00",
  },
];

const categories = [
  { id: "cat-bo", slug: "hoa-bo", name: "Hoa bó", description: "Bó hoa tươi", displayOrder: 1, status: "ACTIVE" },
  { id: "cat-hop", slug: "hop-hoa", name: "Hộp hoa cao cấp", description: "Hộp hoa", displayOrder: 2, status: "ACTIVE" },
];

const q1Products = [
  {
    productId: "p-rose-12",
    sku: "FC-ROSE-RED-12",
    name: "Bó hồng đỏ 12 bông",
    description: "12 bông hồng đỏ Đà Lạt",
    imageUrl: "/images/sample/crimson-roses.webp",
    unitLabel: "BOUQUET",
    categoryId: "cat-bo",
    branchId: branches[0].id,
    unitPrice: "450000.00",
    currencyCode: "VND",
    availableStock: 10,
    inStock: true,
  },
  {
    productId: "p-peony-box",
    sku: "FC-BOX-PEONY",
    name: "Hộp hoa mẫu đơn hồng",
    description: "Hộp tròn kem cắm mẫu đơn",
    imageUrl: "/images/sample/peony-box.jpg",
    unitLabel: "BOX",
    categoryId: "cat-hop",
    branchId: branches[0].id,
    unitPrice: "1350000.00",
    currencyCode: "VND",
    availableStock: 0,
    inStock: false,
  },
];

const hkProducts = [
  {
    ...q1Products[0],
    branchId: branches[1].id,
    unitPrice: "480000.00",
    availableStock: 6,
    inStock: true,
  },
];

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

describe("Live Storefront catalog, product detail, and shared cart", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("loads live catalog, filters in-stock items, adds to cart drawer, and shows cross-branch prices on detail page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/v1/storefront/branches") return json(branches);
        if (url === "/api/v1/storefront/categories") return json(categories);
        if (url.startsWith(`/api/v1/storefront/branches/${branches[0].id}/products`)) {
          return json({ items: q1Products, page: 0, size: 100, totalElements: q1Products.length, totalPages: 1 });
        }
        if (url.startsWith(`/api/v1/storefront/branches/${branches[1].id}/products`)) {
          return json({ items: hkProducts, page: 0, size: 100, totalElements: hkProducts.length, totalPages: 1 });
        }
        return json({ title: "Not found", status: 404 }, 404);
      }),
    );

    render(<StorefrontApp initialPath="/bouquets" />);

    expect(await screen.findByTestId("live-catalog-card-FC-ROSE-RED-12")).toBeInTheDocument();
    expect(screen.getByTestId("live-catalog-card-FC-BOX-PEONY")).toBeInTheDocument();

    // Search without diacritics: "hong do" finds "Bó hồng đỏ 12 bông" (vietnamese-glossary.md §1)
    fireEvent.change(screen.getByLabelText("Tìm theo tên hoa hoặc mã SKU"), { target: { value: "hong do" } });
    expect(screen.getByTestId("live-catalog-card-FC-ROSE-RED-12")).toBeInTheDocument();
    expect(screen.queryByTestId("live-catalog-card-FC-BOX-PEONY")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Tìm theo tên hoa hoặc mã SKU"), { target: { value: "" } });
    expect(screen.getByTestId("live-catalog-card-FC-BOX-PEONY")).toHaveTextContent("FC-BOX-PEONY · Đơn vị: Hộp");

    // Filter to in-stock only
    fireEvent.click(screen.getByLabelText("Chỉ hiện sản phẩm còn hàng tại chi nhánh này"));
    expect(screen.queryByTestId("live-catalog-card-FC-BOX-PEONY")).not.toBeInTheDocument();

    // Add to live cart and open drawer
    const roseCard = screen.getByTestId("live-catalog-card-FC-ROSE-RED-12");
    fireEvent.click(within(roseCard).getByRole("button", { name: "Thêm vào giỏ" }));
    expect(screen.getByTestId("open-bag-btn")).toHaveTextContent("Giỏ hàng 1");

    fireEvent.click(screen.getByTestId("open-bag-btn"));
    const drawer = screen.getByRole("dialog", { name: "Giỏ hàng" });
    expect(within(drawer).getByText("Bó hồng đỏ 12 bông")).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole("button", { name: "Đóng" }));

    // Open product detail and verify cross-branch price comparison table
    fireEvent.click(within(roseCard).getByRole("button", { name: "Chi tiết" }));
    const detail = await screen.findByTestId("live-product-detail");
    const table = within(detail).getByRole("table");
    expect(within(table).getByText("FlowerChain Quận 1")).toBeInTheDocument();
    expect(within(table).getByText("FlowerChain Hoàn Kiếm")).toBeInTheDocument();
    expect(within(table).getByText("450.000 ₫")).toBeInTheDocument();
    expect(within(table).getByText("480.000 ₫")).toBeInTheDocument();
  });
});
