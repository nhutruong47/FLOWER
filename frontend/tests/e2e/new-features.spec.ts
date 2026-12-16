import { expect, test } from "@playwright/test";

const branchQ1 = {
  id: "11111111-1111-4111-8111-111111111111",
  code: "HCM-Q1",
  name: "FlowerChain Quận 1",
  streetAddress: "12 Nguyễn Huệ",
  district: "Quận 1",
  city: "TP. Hồ Chí Minh",
  phone: "0900 000 001",
  latitude: 10.7744,
  longitude: 106.7037,
  maxDeliveryRadiusKm: 8,
  operatingHours: "07:00-21:00",
  status: "ACTIVE",
};

const sampleProduct = {
  productId: "p-rose-12",
  sku: "FC-ROSE-RED-12",
  name: "Bó hồng đỏ 12 bông",
  description: "12 bông hồng đỏ Đà Lạt tuyển chọn.",
  imageUrl: "/images/sample/crimson-roses.webp",
  unitLabel: "BOUQUET",
  categoryId: "cat-bo",
  branchId: branchQ1.id,
  unitPrice: "450000.00",
  currencyCode: "VND",
  availableStock: 15,
  inStock: true,
};

test.describe("Verify newly built FlowerChain features in Chromium", () => {
  test("3D Bouquet Teardown, Luxury Product Detail, Wishlist, Gift Card Cart, and Auto-Geocode all work", async ({ page }) => {
    test.setTimeout(60_000);
    await page.route("**/api/v1/storefront/**", async (route) => {
      const url = route.request().url();
      if (url.endsWith("/branches")) {
        return route.fulfill({ json: [branchQ1] });
      }
      if (url.endsWith("/categories")) {
        return route.fulfill({
          json: [{ id: "cat-bo", slug: "hoa-bo", name: "Hoa bó", description: "Bó hoa tươi", displayOrder: 1, status: "ACTIVE" }],
        });
      }
      if (url.includes("/products")) {
        return route.fulfill({
          json: { items: [sampleProduct], page: 0, size: 100, totalElements: 1, totalPages: 1 },
        });
      }
      if (url.includes("/geocode?")) {
        return route.fulfill({
          json: {
            formattedAddress: "12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh",
            district: "Quận 1",
            city: "TP. Hồ Chí Minh",
            latitude: 10.7744,
            longitude: 106.7037,
            provider: "vietnam-local-fallback",
          },
        });
      }
      return route.fulfill({ status: 404, json: { title: "Not found" } });
    });

    // 1. Homepage: Luxury pillars + 3D Bouquet Teardown
    await page.goto("/");
    await expect(page.getByText("FlowerChain Atelier")).toBeVisible();
    const teardown = page.getByTestId("bouquet-teardown-3d");
    await expect(teardown).toBeVisible();
    await teardown.getByRole("button", { name: "Tách toàn bộ" }).click();
    await expect(teardown.getByText("85%")).toBeVisible();
    await teardown.getByRole("button", { name: "X-Ray" }).click();
    await expect(teardown.getByRole("button", { name: "X-Ray" })).toHaveAttribute("aria-pressed", "true");
    await teardown.getByRole("button", { name: "CAD" }).click();
    await expect(teardown.getByRole("button", { name: "CAD" })).toHaveAttribute("aria-pressed", "true");
    await teardown.getByRole("button", { name: "Mặt cắt" }).click();
    await expect(teardown.getByRole("button", { name: "Mặt cắt" })).toHaveAttribute("aria-pressed", "true");
    await teardown.getByRole("button", { name: "Dạ tiệc" }).click();
    await expect(teardown.getByRole("button", { name: "Dạ tiệc" })).toHaveAttribute("aria-pressed", "true");
    await teardown.getByRole("button", { name: /L-01/ }).click();
    await expect(teardown.getByRole("button", { name: /L-01/ })).toHaveAttribute("aria-pressed", "true");

    // 1a. Bespoke 3D Composer tab & live price update
    await teardown.getByRole("tab", { name: "Tự phối" }).click();
    await expect(teardown.getByTestId("bespoke-3d-composer")).toBeVisible();
    await teardown.getByRole("button", { name: "24 cành" }).click();
    await teardown.getByRole("button", { name: "Linen đen" }).click();
    await expect(teardown.getByTestId("bespoke-3d-price")).toContainText("995.000");

    // 1a2. Editorial Spotlight Palette (Ctrl+K trigger)
    await page.getByTestId("open-spotlight-btn").click();
    await expect(page.getByTestId("spotlight-palette")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("spotlight-palette")).toBeHidden();

    // 1b. Intelligence Lab: AI Sommelier + Haversine Routing Radar + Botanical Freshness Simulator
    const techHub = page.getByTestId("atelier-tech-hub");
    await expect(techHub).toBeVisible();
    await expect(techHub.getByTestId("sommelier-match-score")).toBeVisible();
    await techHub.getByRole("button", { name: "Khai trương" }).click();
    await techHub.getByRole("tab", { name: /Radar Định tuyến/ }).click();
    await expect(techHub.getByTestId("tech-panel-routing")).toBeVisible();
    await techHub.getByRole("tab", { name: /Mô phỏng Độ tươi/ }).click();
    await expect(techHub.getByTestId("freshness-expected-days")).toBeVisible();

    // 2. Catalog: Wishlist heart + open Product Detail
    await page.goto("/bouquets");
    const card = page.getByTestId("live-catalog-card-FC-ROSE-RED-12");
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: /Lưu yêu thích/ }).click();

    // Verify /saved shows the real saved product
    await page.getByRole("button", { name: /Mẫu hoa đã lưu|Saved arrangements/i }).click();
    await expect(page.getByTestId("live-wishlist-page")).toBeVisible();
    await expect(page.getByText("Bó hồng đỏ 12 bông")).toBeVisible();

    // 3. Product Detail: Gift options, Care tab, 3D toggle, Cart Drawer gift tag
    await page.getByRole("button", { name: "Chi tiết" }).click();
    const detail = page.getByTestId("live-product-detail");
    await expect(detail).toBeVisible();
    await expect(detail.getByTestId("botanical-specimen-dossier")).toBeVisible();
    await detail.getByRole("button", { name: "Sinh nhật" }).click();
    await detail.getByLabel("Lời nhắn in thiệp (tùy chọn)").fill("Chúc mừng sinh nhật rực rỡ!");
    await detail.getByRole("tab", { name: "Hướng dẫn chăm sóc" }).click();
    await expect(detail.getByText(/Cắt vát gốc cành hoa/)).toBeVisible();

    // Switch to 3D Teardown mode on Product Detail
    await detail.getByRole("button", { name: "Xem 3D tách lớp" }).click();
    await expect(detail.getByTestId("bouquet-teardown-3d")).toBeVisible();

    // Add to cart & verify Cart Drawer displays gift note
    await detail.getByRole("button", { name: "Thêm vào giỏ" }).click();
    await page.getByTestId("open-bag-btn").click();
    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    await expect(drawer.getByText(/Sinh nhật/)).toBeVisible();
    await expect(drawer.getByText(/Chúc mừng sinh nhật rực rỡ!/)).toBeVisible();

    // 4. Checkout: Auto-geocode button fills lat/lng from address
    await drawer.getByRole("button", { name: "Đặt hàng" }).click();
    await page.locator("#live-deliveryStreetAddress").fill("12 Nguyễn Huệ");
    await page.locator("#live-deliveryDistrict").fill("Quận 1");
    await page.getByRole("button", { name: "Tìm tọa độ từ địa chỉ" }).click();
    await expect(page.locator("#live-latitude")).toHaveValue("10.7744");
    await expect(page.locator("#live-longitude")).toHaveValue("106.7037");
  });

  test("Admin Live Operations hub logs in and displays live inventory and media upload", async ({ page }) => {
    await page.route("**/api/v1/admin/**", async (route) => {
      const url = route.request().url();
      if (url.endsWith("/auth/login")) {
        return route.fulfill({
          json: {
            accessToken: "test-admin-jwt",
            expiresInSeconds: 3600,
            staff: {
              id: "staff-1",
              email: "owner@flowerchain.local",
              fullName: "Chủ chuỗi",
              roles: ["SYSTEM_OWNER"],
              globalAccess: true,
              authorizedBranchIds: [],
            },
          },
        });
      }
      if (url.endsWith("/branches")) return route.fulfill({ json: [branchQ1] });
      if (url.includes("/products")) {
        return route.fulfill({
          json: { items: [{ id: "p-rose-12", sku: "FC-ROSE-RED-12", name: "Bó hồng đỏ 12 bông", unitLabel: "BOUQUET", status: "ACTIVE" }], page: 0, size: 100, totalElements: 1, totalPages: 1 },
        });
      }
      if (url.includes("/inventory")) {
        return route.fulfill({
          json: { items: [{ productId: "p-rose-12", availableStock: 20, reservedStock: 2, updatedAt: "2026-12-08T04:00:00Z" }], page: 0, size: 100, totalElements: 1, totalPages: 1 },
        });
      }
      if (url.includes("/stock-transfers")) {
        return route.fulfill({ json: { items: [], page: 0, size: 50, totalElements: 0, totalPages: 0 } });
      }
      return route.fulfill({ status: 200, json: {} });
    });

    await page.goto("http://127.0.0.1:15174/");
    await page.getByRole("button", { name: "Vận hành trực tiếp" }).click();
    await expect(page.getByTestId("live-admin-ops-login")).toBeVisible();
    await page.locator("#live-ops-email").fill("owner@flowerchain.local");
    await page.locator("#live-ops-password").fill("FlowerDemo#2026");
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page.getByTestId("live-admin-ops")).toBeVisible();
    await expect(page.getByText("Tồn kho thực tế tại chi nhánh (1)")).toBeVisible();
    await page.getByRole("button", { name: "Sản phẩm & Giá chi nhánh" }).click();
    await expect(page.getByText("Tải ảnh sản phẩm lên Storage / CDN")).toBeVisible();
  });
});
