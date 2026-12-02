import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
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
    expect(screen.getByRole("heading", { name: "Order flowers for delivery" })).toBeInTheDocument();
    expect(privateStorefrontPaths).toContain("/order-delivery");
    expect(privateStorefrontPaths).toContain("/checkout");
    expect(screen.queryByText(/online payment/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId("delivery-zone-preset-select")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get delivery quote" })).toBeDisabled();

    await screen.findByText(/2 available at this shop/);
    fireEvent.change(screen.getByLabelText("Quantity for Live garden bouquet"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fill("Email", "customer@example.test");
    fill("Password", "test-pass-123");
    fill("Full name", "Test Customer");
    fill("Phone", "0900000000");
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    await screen.findByText("Signed in as Test Customer");
    expect(window.localStorage.getItem("test-customer-token")).toBeNull();
    expect(window.sessionStorage.getItem("test-customer-token")).toBeNull();

    fill("Recipient name", "Test Recipient");
    fill("Recipient phone", "0900000001");
    fill("Street address", "1 Example Street");
    fill("District", "Test District");
    fill("City", "Test City");
    expect((screen.getByLabelText("Latitude") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Longitude") as HTMLInputElement).value).toBe("");
    fill("Latitude", "91");
    fill("Longitude", "106.7");
    fireEvent.click(screen.getByRole("button", { name: "Get delivery quote" }));
    expect(seenQuotes).toHaveLength(0);
    fill("Latitude", "10.8");
    fireEvent.click(screen.getByRole("button", { name: "Get delivery quote" }));

    const submit = () => screen.getByRole("button", { name: "Place cash-on-delivery order" });
    const confirm = () => screen.getByRole("checkbox", { name: /I confirm the total/ });
    await screen.findByRole("heading", { name: "Review your quote" });
    expect(screen.getByText("Allocated shop: Assigned live shop")).toBeInTheDocument();
    expect(screen.getByText("530,000 VND", { exact: true })).toBeInTheDocument();
    expect(submit()).toBeDisabled();
    fireEvent.click(confirm());
    fireEvent.click(submit());
    await screen.findByText(/get a new quote/i);
    expect(screen.queryByText("ORD-5678")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Review your quote" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Get delivery quote" }));
    await screen.findByRole("heading", { name: "Review your quote" });
    expect((confirm() as HTMLInputElement).checked).toBe(false);
    fireEvent.click(confirm());
    fireEvent.click(submit());
    const retry = await screen.findByRole("button", { name: "Retry same order" });
    expect(screen.queryByText("ORD-5678")).not.toBeInTheDocument();
    fireEvent.click(retry);
    await screen.findByText("ORD-5678");
    expect(screen.getByRole("heading", { name: "Order received" })).toBeInTheDocument();
    expect(screen.getByText("540,000 VND", { exact: true })).toBeInTheDocument();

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
