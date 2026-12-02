import { expect, test } from "@playwright/test";

// The browser talks to stubbed HTTP APIs here. TEST-025 covers persistence and branch scope.
test("TEST-026: live COD checkout receipt and staff cash-due detail agree", async ({ page }) => {
  const branchId = "12345678-2000-4000-8000-123456789001";
  const productId = "12345678-2000-4000-8000-123456789002";
  const customerId = "12345678-2000-4000-8000-123456789003";
  const orderId = "12345678-2000-4000-8000-123456789004";
  const branch = { id: branchId, name: "Test live branch", district: "Test District", city: "Test City" };
  const customer = { id: customerId, fullName: "Test Customer", email: "customer@example.test", phone: "0900000000" };
  const line = { productId, skuSnapshot: "LIVE-COD", productNameSnapshot: "Test live bouquet",
    unitPriceSnapshot: "200000.00", quantity: 1, lineTotalSnapshot: "200000.00" };
  const quote = { processingBranchId: branchId, processingBranchName: branch.name,
    priceChangedFromBrowsingBranch: false, itemsSubtotal: "200000.00", deliveryFee: "35000.00",
    totalAmount: "235000.00", currencyCode: "VND", lines: [line] };
  const order = { ...quote, id: orderId, orderNumber: "ORD-TEST-026", customerId, fulfilmentType: "DELIVERY",
    status: "CONFIRMED", paymentStatus: "UNPAID", paymentMethod: "COD", discountAmount: "0.00",
    recipientName: "Test Recipient", recipientPhone: "0900000001", deliveryStreetAddress: "Test Street",
    deliveryDistrict: branch.district, deliveryCity: branch.city,
    createdAt: "2026-12-02T12:00:00Z", updatedAt: "2026-12-02T12:00:00Z" };
  const paginate = (items: unknown[]) => ({ items, page: 0, size: 20, totalPages: 1, totalElements: items.length });
  let placeCount = 0;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    switch (path) {
      case "/api/v1/storefront/branches":
      case "/api/v1/admin/branches":
        return route.fulfill({ json: [branch] });
      case `/api/v1/storefront/branches/${branchId}/products`:
        return route.fulfill({ json: paginate([{ productId, branchId, sku: line.skuSnapshot,
          name: line.productNameSnapshot, unitPrice: line.unitPriceSnapshot, currencyCode: "VND", inStock: true, availableStock: 2 }]) });
      case "/api/v1/storefront/auth/login":
        return route.fulfill({ json: { accessToken: "browser-test-customer", expiresInSeconds: 600, customer } });
      case "/api/v1/storefront/orders/quote":
        expect(request.headers().authorization).toBe("Bearer browser-test-customer");
        return route.fulfill({ json: quote });
      case "/api/v1/storefront/orders/cod":
        expect(request.method()).toBe("POST");
        expect(request.headers().authorization).toBe("Bearer browser-test-customer");
        expect(request.headers()["idempotency-key"]).toBeTruthy();
        expect(request.postDataJSON()).toMatchObject({ fulfilmentType: "DELIVERY", paymentMethod: "COD",
          confirmedProcessingBranchId: branchId, confirmedTotalAmount: quote.totalAmount,
          deliveryLatitude: 10.8, deliveryLongitude: 106.7, items: [{ productId, quantity: 1 }] });
        placeCount += 1;
        return route.fulfill({ status: 201, json: order });
      case "/api/v1/admin/auth/login":
        return route.fulfill({ json: { accessToken: "browser-test-staff", expiresInSeconds: 600,
          staff: { fullName: "Test Branch Manager", roles: ["BRANCH_MANAGER"], globalAccess: false, authorizedBranchIds: [branchId] } } });
      case "/api/v1/admin/orders":
        expect(request.headers().authorization).toBe("Bearer browser-test-staff");
        expect(new URL(request.url()).searchParams.get("fulfilmentType")).toBe("DELIVERY");
        return route.fulfill({ json: paginate(placeCount === 1 ? [order] : []) });
      case `/api/v1/admin/orders/${orderId}/delivery`:
        return route.fulfill({ status: 404, json: { status: 404 } });
      default:
        return route.abort();
    }
  });

  await page.goto("/order-delivery");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("heading", { name: "Đặt giao hoa tận nơi" })).toBeVisible();
  await expect(page.getByTestId("simulate-verified-webhook-btn")).toHaveCount(0);
  await page.getByRole("button", { name: "Thêm Test live bouquet vào giỏ" }).click();
  await expect(page.getByLabel("Số lượng Test live bouquet", { exact: true })).toHaveValue("1");
  await page.getByLabel("Email", { exact: true }).fill(customer.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("Đang đăng nhập: Test Customer")).toBeVisible();
  const fields = { "Tên người nhận": order.recipientName, "Số điện thoại người nhận": order.recipientPhone,
    "Số nhà, tên đường": order.deliveryStreetAddress, "Quận/huyện": branch.district, "Tỉnh/thành phố": branch.city,
    "Vĩ độ": "10.8", "Kinh độ": "106.7" };
  for (const [name, value] of Object.entries(fields)) await page.getByLabel(name, { exact: true }).fill(value);
  await page.getByRole("button", { name: "Lấy báo giá giao hàng" }).click();
  await expect(page.getByRole("heading", { name: "Kiểm tra báo giá" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Kiểm tra báo giá" }).getByText("235.000 ₫", { exact: true })).toBeVisible();
  await page.getByRole("checkbox", { name: /Tôi xác nhận tổng tiền/ }).check();
  await page.getByRole("button", { name: "Đặt hàng, thanh toán khi nhận" }).click();
  await expect(page.getByRole("heading", { name: "Đã nhận đơn" })).toBeVisible();
  await expect(page.getByText(order.orderNumber, { exact: true })).toBeVisible();

  await page.goto("http://127.0.0.1:15174");
  await page.getByRole("button", { name: "Giao hàng trực tiếp", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill("staff@example.test");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("test-only-password");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.getByRole("button", { name: /ORD-TEST-026/ }).click();
  await expect(page.getByRole("heading", { name: `Đơn hàng ${order.orderNumber}` })).toBeVisible();
  await expect(page.getByText("Thanh toán khi nhận hàng (COD)", { exact: true })).toBeVisible();
  await expect(page.getByText("235.000 ₫")).toBeVisible();
  await expect(page.getByText("Chưa ghi nhận thu tiền")).toBeVisible();
  expect(placeCount).toBe(1);
});
