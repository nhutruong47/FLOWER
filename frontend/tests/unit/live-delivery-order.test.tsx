import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { StorefrontApp } from "../../storefront/src/StorefrontApp";
import { privateStorefrontPaths } from "../../storefront/src/storefrontSeo";

it("TEST-024: confirms a live COD quote and safely retries the same attempted order", async () => {
  const branchId = "12345678-1234-4123-8123-123456789001";
  const allocatedId = "12345678-1234-4123-8123-123456789002";
  const productId = "12345678-1234-4123-8123-123456789003";
  const customerId = "12345678-1234-4123-8123-123456789004";
  const attempts: Array<{ body: unknown; key: string | null }> = [];
  const seenQuotes: unknown[] = [];
  const line = {
    productId, skuSnapshot: "LIVE-01", productNameSnapshot: "Live garden bouquet",
    unitPriceSnapshot: "500000.00", quantity: 1, lineTotalSnapshot: "500000.00",
  };
  const quote = {
    processingBranchId: allocatedId, processingBranchName: "Assigned live shop",
    priceChangedFromBrowsingBranch: true, itemsSubtotal: "500000.00", deliveryFee: "30000.00",
    totalAmount: "530000.00", currencyCode: "VND", lines: [line],
  };
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json" },
  });
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    switch (url.split("?")[0]) {
      case "/api/v1/storefront/branches":
        expect(headers.has("Authorization")).toBe(false);
        return json([{ id: branchId, name: "Browsing live shop" }, { id: allocatedId, name: "Assigned live shop" }]);
      case `/api/v1/storefront/branches/${branchId}/products`:
        expect(headers.has("Authorization")).toBe(false);
        return json({ items: [{ productId, branchId, name: "Live garden bouquet", sku: "LIVE-01", availableStock: 2,
          inStock: true, unitPrice: "450000.00", currencyCode: "VND" }], totalPages: 1 });
      case "/api/v1/storefront/auth/register":
        expect(init?.method).toBe("POST");
        expect(body).toEqual({ email: "customer@example.test", password: "test-pass-123", fullName: "Test Customer", phone: "0900000000" });
        expect(headers.has("Authorization")).toBe(false);
        return json({ accessToken: "test-customer-token", expiresInSeconds: 600,
          customer: { id: customerId, email: "customer@example.test", fullName: "Test Customer", phone: "0900000000" } }, 201);
      case "/api/v1/storefront/orders/quote":
        expect(init?.method).toBe("POST");
        expect(headers.get("Authorization")).toBe("Bearer test-customer-token");
        seenQuotes.push(body);
        return json(seenQuotes.length === 1 ? quote : { ...quote, deliveryFee: "40000.00", totalAmount: "540000.00" });
      case "/api/v1/storefront/orders/cod":
        expect(init?.method).toBe("POST");
        expect(headers.get("Authorization")).toBe("Bearer test-customer-token");
        attempts.push({ body, key: headers.get("Idempotency-Key") });
        if (attempts.length === 1) return json({ status: 409, errorCode: "ORDER_PRICE_MISMATCH" }, 409);
        if (attempts.length === 2) throw new TypeError("Network interrupted");
        return json({ ...quote, id: "12345678-1234-4123-8123-123456789005", orderNumber: "ORD-5678",
          customerId, status: "CONFIRMED", fulfilmentType: "DELIVERY", paymentStatus: "UNPAID",
          totalAmount: "540000.00", deliveryFee: "40000.00", discountAmount: "0.00" }, 201);
      default:
        throw new Error(`Unexpected fetch path: ${url}`);
    }
  });

  vi.stubGlobal("fetch", fetchMock);
  const view = render(<StorefrontApp initialPath="/checkout" />);
  try {
    expect(screen.getByRole("heading", { name: "Đặt giao hoa tận nơi" })).toBeInTheDocument();
    expect(privateStorefrontPaths).toContain("/order-delivery");
    expect(privateStorefrontPaths).toContain("/checkout");
    expect(screen.queryByText(/thanh toán trực tuyến/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId("delivery-zone-preset-select")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lấy báo giá giao hàng" })).toBeDisabled();

    await screen.findByText(/Còn 2 tại chi nhánh này/);
    expect(screen.getByText("LIVE-01 · 450.000 ₫")).toBeInTheDocument();
    // TASK-034: the cart lists only chosen flowers; the others are added from the list below it.
    fireEvent.click(screen.getByRole("button", { name: "Thêm Live garden bouquet vào giỏ" }));
    expect((screen.getByLabelText("Số lượng Live garden bouquet") as HTMLInputElement).value).toBe("1");
    expect(screen.queryByRole("button", { name: "Thêm Live garden bouquet vào giỏ" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill("Email", "customer@example.test");
    fill("Mật khẩu", "test-pass-123");
    fill("Họ và tên", "Test Customer");
    fill("Số điện thoại", "0900000000");
    fireEvent.click(screen.getByRole("button", { name: "Đăng ký" }));
    await screen.findByText("Đang đăng nhập: Test Customer");
    expect(window.localStorage.getItem("test-customer-token")).toBeNull();
    expect(window.sessionStorage.getItem("test-customer-token")).toBeNull();

    fill("Tên người nhận", "Test Recipient");
    fill("Số điện thoại người nhận", "0900000001");
    fill("Số nhà, tên đường", "1 Example Street");
    fill("Quận/huyện", "Test District");
    fill("Tỉnh/thành phố", "Test City");
    expect((screen.getByLabelText("Vĩ độ") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Kinh độ") as HTMLInputElement).value).toBe("");
    fill("Vĩ độ", "91");
    fill("Kinh độ", "106.7");
    fireEvent.click(screen.getByRole("button", { name: "Lấy báo giá giao hàng" }));
    expect(seenQuotes).toHaveLength(0);
    fill("Vĩ độ", "10.8");
    fireEvent.click(screen.getByRole("button", { name: "Lấy báo giá giao hàng" }));

    const submit = () => screen.getByRole("button", { name: "Đặt hàng, thanh toán khi nhận" });
    const confirm = () => screen.getByRole("checkbox", { name: /Tôi xác nhận tổng tiền/ });
    await screen.findByRole("heading", { name: "Kiểm tra báo giá" });
    expect(screen.getByText("Chi nhánh xử lý: Assigned live shop")).toBeInTheDocument();
    // formatVnd joins the amount and "₫" with a no-break space; the default text matcher reads it as a space.
    // The order summary shows the same total, so look inside the quote check.
    expect(within(screen.getByRole("region", { name: "Kiểm tra báo giá" })).getByText("530.000 ₫", { exact: true }))
      .toBeInTheDocument();
    expect(submit()).toBeDisabled();
    fireEvent.click(confirm());
    fireEvent.click(submit());
    await screen.findByText(/lấy báo giá mới/i);
    // The error code stays visible for support (vietnamese-glossary.md §4).
    expect(screen.getByText("Mã lỗi: ORDER_PRICE_MISMATCH (409)")).toBeInTheDocument();
    expect(screen.queryByText("ORD-5678")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Kiểm tra báo giá" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lấy báo giá giao hàng" }));
    await screen.findByRole("heading", { name: "Kiểm tra báo giá" });
    expect((confirm() as HTMLInputElement).checked).toBe(false);
    fireEvent.click(confirm());
    fireEvent.click(submit());
    const retry = await screen.findByRole("button", { name: "Thử lại đúng đơn này" });
    expect(screen.queryByText("ORD-5678")).not.toBeInTheDocument();
    fireEvent.click(retry);
    await screen.findByText("ORD-5678");
    expect(screen.getByRole("heading", { name: "Đã nhận đơn" })).toBeInTheDocument();
    expect(screen.getByText("540.000 ₫", { exact: true })).toBeInTheDocument();
    expect(screen.getByText(/Trạng thái đơn: Đã xác nhận/)).toBeInTheDocument();

    const items = [{ productId, quantity: 1 }];
    expect(seenQuotes).toEqual(Array(2).fill({ browsingBranchId: branchId, fulfilmentType: "DELIVERY",
      deliveryLatitude: 10.8, deliveryLongitude: 106.7, items }));
    const orderPayload = { fulfilmentType: "DELIVERY", paymentMethod: "COD", recipientName: "Test Recipient",
      recipientPhone: "0900000001", deliveryStreetAddress: "1 Example Street", deliveryDistrict: "Test District",
      deliveryCity: "Test City", deliveryLatitude: 10.8, deliveryLongitude: 106.7, confirmedProcessingBranchId: allocatedId,
      confirmedTotalAmount: "540000.00", items };
    expect(attempts).toEqual([
      { body: { ...orderPayload, confirmedTotalAmount: "530000.00" }, key: expect.any(String) },
      { body: orderPayload, key: expect.any(String) },
      { body: orderPayload, key: attempts[1]?.key },
    ]);
    expect(attempts[1].key).not.toBe(attempts[0].key);
  } finally {
    view.unmount();
    vi.unstubAllGlobals();
  }
});
