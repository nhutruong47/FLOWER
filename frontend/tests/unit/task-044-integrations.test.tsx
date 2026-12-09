import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  createApiClient,
  problemText,
  TURNSTILE_HEADER,
  TURNSTILE_SCRIPT_URL,
  TURNSTILE_SETTINGS_WAIT_MS,
  type CustomerAuthResponse,
  type TurnstileApi,
  type TurnstileRenderOptions,
} from "@flowerchain/shared";
import { LiveDeliveryOrder } from "../../storefront/src/LiveDeliveryOrder";
import { LivePaymentStatus, readPaymentReturn } from "../../storefront/src/LivePaymentStatus";
import { LiveCustomerAuthForm, LiveOrdersPage } from "../../storefront/src/LiveStorefrontPages";
import { StorefrontApp } from "../../storefront/src/StorefrontApp";
import { gatewayNavigation } from "../../storefront/src/livePayments";
import type { LiveCartController } from "../../storefront/src/liveCartAndAuth";
import { getStorefrontSeo, privateStorefrontPaths } from "../../storefront/src/storefrontSeo";
import { LiveAdminOperations } from "../../admin/src/LiveAdminOperations";
import { LiveDeliveryDesk } from "../../admin/src/LiveDeliveryDesk";

// TASK-044: online payment, courier dispatch and bot protection in the UI. The backend is mocked at fetch level.

type Call = { url: string; path: string; method: string; headers: Headers; body: unknown };
type Route = (call: Call) => Response | Promise<Response> | undefined;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": status >= 400 ? "application/problem+json" : "application/json" },
  });
}

function problem(status: number, errorCode: string) {
  return json({
    type: "https://flowerchain.com/problems/test", title: "English title", status,
    detail: "English detail from the server", errorCode, timestamp: "2026-12-09T00:00:00Z",
  }, status);
}

/** Stubs fetch; every request is recorded, and a request no route answers fails the way a network error does. */
function mockApi(route: Route) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const call: Call = {
      url,
      path: url.split("?")[0],
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
    };
    calls.push(call);
    const response = await route(call);
    if (!response) throw new TypeError(`Unexpected request ${call.method} ${url}`);
    return response;
  }));
  return calls;
}

const turnstileOff = (call: Call) => (call.path === "/api/v1/public/turnstile" ? json({ enabled: false, siteKey: null }) : undefined);
const turnstileOn = (call: Call) => (call.path === "/api/v1/public/turnstile" ? json({ enabled: true, siteKey: "test-site-key" }) : undefined);

/** A stand-in for Cloudflare's window.turnstile that records what the widget asks of it. */
function fakeTurnstile() {
  const rendered: TurnstileRenderOptions[] = [];
  const api: TurnstileApi = {
    render: vi.fn((_container: HTMLElement, options: TurnstileRenderOptions) => {
      rendered.push(options);
      return `widget-${rendered.length}`;
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  };
  return { api, rendered };
}

const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete window.turnstile;
  document.head.querySelectorAll(`script[src="${TURNSTILE_SCRIPT_URL}"]`).forEach((script) => script.remove());
  window.history.replaceState(null, "", "/");
});

describe("TASK-044: shared API client", () => {
  it("sends extra headers on POST without breaking the existing three-argument calls", async () => {
    const calls = mockApi(() => json({ ok: true }));
    const api = createApiClient({ getAccessToken: () => "test-token" });
    await api.post("/first", { a: 1 }, "key-1", { [TURNSTILE_HEADER]: "token-1" });
    await api.post("/second", { a: 2 }, "key-2");
    await api.post("/third");

    expect(calls[0].headers.get(TURNSTILE_HEADER)).toBe("token-1");
    expect(calls[0].headers.get("Idempotency-Key")).toBe("key-1");
    expect(calls[0].headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0].headers.get("Content-Type")).toBe("application/json");
    expect(calls[1].headers.has(TURNSTILE_HEADER)).toBe(false);
    expect(calls[1].headers.get("Idempotency-Key")).toBe("key-2");
    expect(calls[2].headers.has("Content-Type")).toBe(false);
  });
});

describe("TASK-044: security review follow-up error texts", () => {
  it("explains the new payment refusals in Vietnamese instead of the generic 409/400 text", () => {
    const generic409 = problemText({ status: 409, errorCode: "UNKNOWN_CODE" }).title;
    for (const errorCode of ["CHECKOUT_SESSION_LIMIT", "ORDER_AWAITING_ONLINE_PAYMENT"]) {
      const text = problemText({ status: 409, errorCode });
      expect(text.title).not.toBe(generic409);
      expect(text.message.length).toBeGreaterThan(20);
    }
    expect(problemText({ status: 400, errorCode: "ONLINE_CHECKOUT_REQUIRED" }).title).toBe("Vui lòng đặt lại đơn");
    expect(problemText({ status: 400, errorCode: "ONLINE_DELIVERY_REQUIRED" }).message).toContain("giao tận nơi");
  });
});

describe("TASK-044: online payment in the live delivery checkout", () => {
  const branchId = "44444444-0000-4000-8000-000000000001";
  const allocatedId = "44444444-0000-4000-8000-000000000002";
  const productId = "44444444-0000-4000-8000-000000000003";
  const customerId = "44444444-0000-4000-8000-000000000004";
  const orderId = "44444444-0000-4000-8000-000000000005";
  const checkoutUrl = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef=123456789012345";
  const session: CustomerAuthResponse = {
    accessToken: "test-customer-token", expiresInSeconds: 600,
    customer: { id: customerId, email: "customer@example.test", fullName: "Test Customer", phone: "0900000000" },
  };
  const line = {
    productId, skuSnapshot: "LIVE-01", productNameSnapshot: "Live garden bouquet",
    unitPriceSnapshot: "500000.00", quantity: 1, lineTotalSnapshot: "500000.00",
  };
  const quote = {
    processingBranchId: allocatedId, processingBranchName: "Assigned live shop", priceChangedFromBrowsingBranch: false,
    itemsSubtotal: "500000.00", deliveryFee: "30000.00", totalAmount: "530000.00", currencyCode: "VND", lines: [line],
  };
  const onlineOrder = {
    ...quote, id: orderId, orderNumber: "ORD-ONLINE-1", customerId, fulfilmentType: "DELIVERY",
    status: "PENDING_PAYMENT", paymentMethod: "ONLINE_GATEWAY", paymentStatus: "UNPAID", discountAmount: "0.00",
    recipientName: "Test Recipient", recipientPhone: "0900000001", createdAt: "2026-12-09T00:00:00Z", updatedAt: "2026-12-09T00:00:00Z",
  };
  const providers = [
    { id: "vnpay", displayName: "VNPay", sandbox: false },
    { id: "sandbox", displayName: "Cổng thử", sandbox: true },
  ];
  const cart: LiveCartController = {
    items: [{ productId, sku: "LIVE-01", name: "Live garden bouquet", unitPrice: "450000.00", availableStock: 2, quantity: 1 }],
    totalCount: 1, subtotal: 450000, addItem: vi.fn(), setQuantity: vi.fn(), removeItem: vi.fn(), clear: vi.fn(),
  };

  function checkoutRoutes(offered: unknown[], extra: Route): Route {
    return (call) => {
      switch (call.path) {
        case "/api/v1/storefront/branches":
          return json([{ id: branchId, name: "Browsing live shop" }, { id: allocatedId, name: "Assigned live shop" }]);
        case `/api/v1/storefront/branches/${branchId}/products`:
          return json({ items: [{ productId, branchId, name: "Live garden bouquet", sku: "LIVE-01", availableStock: 2,
            inStock: true, unitPrice: "450000.00", currencyCode: "VND" }], totalPages: 1 });
        case "/api/v1/storefront/payments/providers":
          expect(call.headers.has("Authorization")).toBe(false);
          return json({ providers: offered });
        case "/api/v1/storefront/orders/quote":
          return json(quote);
        default:
          return turnstileOff(call) ?? extra(call);
      }
    };
  }

  async function reachQuoteReview() {
    await screen.findByText(/Còn 2 tại chi nhánh này/);
    fill("Tên người nhận", "Test Recipient");
    fill("Số điện thoại người nhận", "0900000001");
    fill("Số nhà, tên đường", "1 Example Street");
    fill("Quận/huyện", "Test District");
    fill("Tỉnh/thành phố", "Test City");
    fill("Vĩ độ", "10.8");
    fill("Kinh độ", "106.7");
    fireEvent.click(screen.getByRole("button", { name: "Lấy báo giá giao hàng" }));
    await screen.findByRole("heading", { name: "Kiểm tra báo giá" });
  }

  it("hides the online option when the server offers no gateway", async () => {
    const calls = mockApi(checkoutRoutes([], () => undefined));
    render(<LiveDeliveryOrder cart={cart} sharedSession={session} />);
    await waitFor(() => expect(calls.some(({ path }) => path === "/api/v1/storefront/payments/providers")).toBe(true));
    await reachQuoteReview();

    expect(screen.queryByRole("group", { name: "Phương thức thanh toán" })).not.toBeInTheDocument();
    expect(screen.queryByText(/trực tuyến/i)).not.toBeInTheDocument();
    expect(screen.getByText("Thanh toán khi nhận hàng")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đặt hàng, thanh toán khi nhận" })).toBeInTheDocument();
  });

  it("places an online order, retries it with the same key, then opens a checkout session and goes to the gateway", async () => {
    const assign = vi.spyOn(gatewayNavigation, "assign").mockImplementation(() => undefined);
    let onlineAttempts = 0;
    const calls = mockApi(checkoutRoutes(providers, (call) => {
      if (call.path === "/api/v1/storefront/orders/online") {
        onlineAttempts += 1;
        if (onlineAttempts === 1) throw new TypeError("Network interrupted");
        return json(onlineOrder, 201);
      }
      if (call.path === "/api/v1/storefront/payments/checkout-session") {
        return json({ orderId, orderNumber: "ORD-ONLINE-1", provider: "vnpay", reference: "123456789012345",
          checkoutUrl, amount: "530000.00", currencyCode: "VND", expiresAt: "2026-12-09T00:15:00Z" });
      }
      return undefined;
    }));
    render(<LiveDeliveryOrder cart={cart} sharedSession={session} />);

    // The page says online payment exists only once the server offers a gateway.
    expect(await screen.findByText("Thanh toán khi nhận hàng hoặc trực tuyến")).toBeInTheDocument();
    await reachQuoteReview();

    const choice = screen.getByRole("group", { name: "Phương thức thanh toán" });
    expect(within(choice).getByRole("radio", { name: "Thanh toán khi nhận hàng (COD)" })).toBeChecked();
    expect(within(choice).getByRole("radio", { name: "Thanh toán thử qua Cổng thử (chế độ thử nghiệm, không trừ tiền thật)" }))
      .not.toBeChecked();
    fireEvent.click(within(choice).getByRole("radio", { name: "Thanh toán trực tuyến qua VNPay" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận tổng tiền/ }));
    fireEvent.click(screen.getByRole("button", { name: "Đặt hàng và thanh toán trực tuyến" }));

    // An interrupted attempt is retried as the same order: same endpoint, same body, same Idempotency-Key.
    const retry = await screen.findByRole("button", { name: "Thử lại đúng đơn này" });
    expect(within(screen.getByRole("group", { name: "Phương thức thanh toán" }))
      .getByRole("radio", { name: "Thanh toán trực tuyến qua VNPay" })).toBeDisabled();
    fireEvent.click(retry);

    expect(await screen.findByRole("heading", { name: "Đơn hàng chờ thanh toán" })).toBeInTheDocument();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(checkoutUrl));
    expect(assign).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Đang chuyển tới cổng thanh toán…")).toBeInTheDocument();

    const posts = calls.filter(({ method, path }) => method === "POST" && path !== "/api/v1/storefront/orders/quote");
    expect(posts.map(({ path }) => path)).toEqual([
      "/api/v1/storefront/orders/online",
      "/api/v1/storefront/orders/online",
      "/api/v1/storefront/payments/checkout-session",
    ]);
    expect(posts[0].body).toEqual({
      fulfilmentType: "DELIVERY", paymentMethod: "ONLINE_GATEWAY", recipientName: "Test Recipient",
      recipientPhone: "0900000001", deliveryStreetAddress: "1 Example Street", deliveryDistrict: "Test District",
      deliveryCity: "Test City", deliveryLatitude: 10.8, deliveryLongitude: 106.7,
      confirmedProcessingBranchId: allocatedId, confirmedTotalAmount: "530000.00", items: [{ productId, quantity: 1 }],
    });
    expect(posts[1].body).toEqual(posts[0].body);
    expect(posts[0].headers.get("Idempotency-Key")).toBeTruthy();
    expect(posts[1].headers.get("Idempotency-Key")).toBe(posts[0].headers.get("Idempotency-Key"));
    expect(posts[1].headers.get("Authorization")).toBe("Bearer test-customer-token");
    expect(posts[2].body).toEqual({ orderId, provider: "vnpay" });
    expect(posts[2].headers.get("Authorization")).toBe("Bearer test-customer-token");
  });

  it("keeps the order waiting for payment and offers Thanh toán lại when the checkout session fails", async () => {
    const assign = vi.spyOn(gatewayNavigation, "assign").mockImplementation(() => undefined);
    let sessions = 0;
    const calls = mockApi(checkoutRoutes(providers.slice(0, 1), (call) => {
      if (call.path === "/api/v1/storefront/orders/online") return json(onlineOrder, 201);
      if (call.path === "/api/v1/storefront/payments/checkout-session") {
        sessions += 1;
        if (sessions === 1) return problem(502, "PAYMENT_GATEWAY_ERROR");
        return json({ orderId, orderNumber: "ORD-ONLINE-1", provider: "vnpay", reference: "123456789012345",
          checkoutUrl, amount: "530000.00", currencyCode: "VND", expiresAt: "2026-12-09T00:15:00Z" });
      }
      return undefined;
    }));
    render(<LiveDeliveryOrder cart={cart} sharedSession={session} />);
    await screen.findByText("Thanh toán khi nhận hàng hoặc trực tuyến");
    await reachQuoteReview();
    fireEvent.click(screen.getByRole("radio", { name: "Thanh toán trực tuyến qua VNPay" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận tổng tiền/ }));
    fireEvent.click(screen.getByRole("button", { name: "Đặt hàng và thanh toán trực tuyến" }));

    const again = await screen.findByRole("button", { name: "Thanh toán lại" });
    expect(screen.getByRole("heading", { name: "Đơn hàng chờ thanh toán" })).toBeInTheDocument();
    expect(screen.getByText(/Trạng thái đơn: Chờ thanh toán/)).toBeInTheDocument();
    expect(screen.getByText("Trạng thái thanh toán: Chưa thanh toán.")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Cổng thanh toán chưa phản hồi");
    expect(screen.getByText("Mã lỗi: PAYMENT_GATEWAY_ERROR (502)")).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();

    fireEvent.click(again);
    await waitFor(() => expect(assign).toHaveBeenCalledWith(checkoutUrl));
    // The order was placed once; only the checkout session was asked for again.
    expect(calls.filter(({ path }) => path === "/api/v1/storefront/orders/online")).toHaveLength(1);
    expect(calls.filter(({ path }) => path === "/api/v1/storefront/payments/checkout-session")).toHaveLength(2);
  });

  it("falls back to cash on delivery when the server answers ONLINE_PAYMENT_UNAVAILABLE", async () => {
    mockApi(checkoutRoutes(providers.slice(0, 1), (call) =>
      call.path === "/api/v1/storefront/orders/online" ? problem(409, "ONLINE_PAYMENT_UNAVAILABLE") : undefined));
    render(<LiveDeliveryOrder cart={cart} sharedSession={session} />);
    await screen.findByText("Thanh toán khi nhận hàng hoặc trực tuyến");
    await reachQuoteReview();
    fireEvent.click(screen.getByRole("radio", { name: "Thanh toán trực tuyến qua VNPay" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận tổng tiền/ }));
    fireEvent.click(screen.getByRole("button", { name: "Đặt hàng và thanh toán trực tuyến" }));

    expect(await screen.findByText(/Thanh toán trực tuyến hiện tạm ngưng nên đơn chưa được tạo/)).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Phương thức thanh toán" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đặt hàng, thanh toán khi nhận" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /Tôi xác nhận tổng tiền/ })).not.toBeChecked();
  });
});

describe("TASK-044: paying an online order from the orders page", () => {
  const customerId = "44444444-2222-4000-8000-000000000001";
  const session: CustomerAuthResponse = {
    accessToken: "test-customer-token", expiresInSeconds: 600,
    customer: { id: customerId, email: "customer@example.test", fullName: "Test Customer", phone: "0900000000" },
  };
  const base = {
    customerId, processingBranchId: "b-1", fulfilmentType: "DELIVERY", itemsSubtotal: "500000.00", deliveryFee: "30000.00",
    discountAmount: "0.00", totalAmount: "530000.00", currencyCode: "VND", recipientName: "Test Recipient",
    recipientPhone: "0900000001", deliveryStreetAddress: "1 Example Street", deliveryDistrict: "Test District",
    deliveryCity: "Test City", lines: [], createdAt: "2026-12-09T00:00:00Z", updatedAt: "2026-12-09T00:00:00Z",
  };
  const unpaid = { ...base, id: "o-online", orderNumber: "ORD-ONLINE-2", status: "PENDING_PAYMENT",
    paymentMethod: "ONLINE_GATEWAY", paymentStatus: "UNPAID" };
  const cod = { ...base, id: "o-cod", orderNumber: "ORD-COD-2", status: "CONFIRMED", paymentMethod: "COD", paymentStatus: "UNPAID" };
  const checkoutUrl = "https://pay.payos.vn/web/abc123";

  function ordersRoutes(providers: unknown[]): Route {
    return (call) => {
      if (call.path === "/api/v1/storefront/orders") return json({ items: [unpaid, cod], page: 0, size: 20, totalPages: 1, totalElements: 2 });
      if (call.path === "/api/v1/storefront/payments/providers") return json({ providers });
      if (call.path === "/api/v1/storefront/payments/checkout-session") {
        return json({ orderId: unpaid.id, orderNumber: unpaid.orderNumber, provider: "payos", reference: "987654321",
          checkoutUrl, amount: "530000.00", currencyCode: "VND", expiresAt: "2026-12-09T00:15:00Z" });
      }
      return undefined;
    };
  }

  it("offers Thanh toán only for an unpaid online order, opens a checkout session and goes to the gateway", async () => {
    const assign = vi.spyOn(gatewayNavigation, "assign").mockImplementation(() => undefined);
    const calls = mockApi(ordersRoutes([{ id: "payos", displayName: "PayOS", sandbox: false }]));
    render(<LiveOrdersPage session={session} onSessionChange={vi.fn()} onGoOrderDelivery={vi.fn()} />);

    const pay = await screen.findByRole("button", { name: "Thanh toán" });
    expect(screen.getAllByRole("button", { name: "Thanh toán" })).toHaveLength(1);
    expect(screen.getByText("ORD-COD-2")).toBeInTheDocument();
    fireEvent.click(pay);

    await waitFor(() => expect(assign).toHaveBeenCalledWith(checkoutUrl));
    const session_ = calls.find(({ path }) => path === "/api/v1/storefront/payments/checkout-session");
    expect(session_?.body).toEqual({ orderId: "o-online", provider: "payos" });
    expect(session_?.headers.get("Authorization")).toBe("Bearer test-customer-token");
    expect(screen.getByRole("button", { name: "Đang chuyển tới cổng thanh toán…" })).toBeDisabled();

    // Back from the gateway (page restored from the back/forward cache): the button works again.
    const back = new Event("pageshow");
    Object.defineProperty(back, "persisted", { value: true });
    act(() => {
      window.dispatchEvent(back);
    });
    expect(screen.getByRole("button", { name: "Thanh toán" })).toBeEnabled();
  });

  it("shows no Thanh toán button when the server offers no gateway, and lets the customer choose in the detail", async () => {
    mockApi(ordersRoutes([]));
    const view = render(<LiveOrdersPage session={session} onSessionChange={vi.fn()} onGoOrderDelivery={vi.fn()} />);
    await screen.findByText("ORD-ONLINE-2");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Thanh toán" })).not.toBeInTheDocument());
    view.unmount();

    const assign = vi.spyOn(gatewayNavigation, "assign").mockImplementation(() => undefined);
    const calls = mockApi(ordersRoutes([
      { id: "vnpay", displayName: "VNPay", sandbox: false },
      { id: "payos", displayName: "PayOS", sandbox: false },
    ]));
    render(<LiveOrdersPage session={session} onSessionChange={vi.fn()} onGoOrderDelivery={vi.fn()} />);
    await screen.findByRole("button", { name: "Thanh toán" });
    fireEvent.click(screen.getAllByRole("button", { name: "Xem chi tiết" })[0]);
    expect(await screen.findByText(/Phương thức thanh toán: Thanh toán trực tuyến\. Trạng thái thanh toán: Chưa thanh toán\./))
      .toBeInTheDocument();
    const choice = screen.getByRole("group", { name: "Cổng thanh toán" });
    fireEvent.click(within(choice).getByRole("radio", { name: "Thanh toán trực tuyến qua PayOS" }));
    fireEvent.click(screen.getByRole("button", { name: "Thanh toán" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith(checkoutUrl));
    expect(calls.find(({ path }) => path === "/api/v1/storefront/payments/checkout-session")?.body)
      .toEqual({ orderId: "o-online", provider: "payos" });
  });
});

describe("TASK-044: payment status page after the gateway redirect", () => {
  const status = (paymentStatus: string, extra: Record<string, unknown> = {}) => json({
    reference: "123456789012345", provider: "vnpay", orderNumber: "ORD-ONLINE-1", orderStatus: "PENDING_PAYMENT",
    paymentStatus, amount: "530000.00", currencyCode: "VND", sessionStatus: "OPEN", ...extra,
  });

  it("reads the reference from vnp_TxnRef, orderCode or reference, and PayOS cancel=true", () => {
    expect(readPaymentReturn("?vnp_TxnRef=111&vnp_ResponseCode=00")).toEqual({ reference: "111", cancelled: false });
    expect(readPaymentReturn("?code=00&orderCode=222&cancel=true&status=CANCELLED")).toEqual({ reference: "222", cancelled: true });
    expect(readPaymentReturn("?reference=333")).toEqual({ reference: "333", cancelled: false });
    expect(readPaymentReturn("?vnp_TxnRef=111&reference=333")).toEqual({ reference: "111", cancelled: false });
    expect(readPaymentReturn("?reference=12ab")).toEqual({ reference: null, cancelled: false });
    expect(readPaymentReturn("")).toEqual({ reference: null, cancelled: false });
  });

  it("waits while the server says UNPAID and shows paid only once the server says PAID", async () => {
    let checks = 0;
    const calls = mockApi((call) => {
      if (call.path !== "/api/v1/storefront/payments/status") return undefined;
      checks += 1;
      return status(checks < 3 ? "UNPAID" : "PAID");
    });
    render(<LivePaymentStatus search="?vnp_TxnRef=123456789012345&vnp_ResponseCode=00" pollIntervalMs={50}
      onOpenOrders={vi.fn()} onContinueShopping={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Đang chờ máy chủ xác nhận thanh toán" })).toBeInTheDocument();
    expect(screen.getByText(/chưa chứng minh bạn đã thanh toán/)).toBeInTheDocument();
    expect(await screen.findByText("Chưa thanh toán")).toBeInTheDocument();
    expect(screen.getByText("ORD-ONLINE-1")).toBeInTheDocument();
    // The vnp_ResponseCode=00 in the address is not trusted: the page still waits for the server.
    expect(screen.getByRole("heading", { name: "Đang chờ máy chủ xác nhận thanh toán" })).toBeInTheDocument();

    expect(await screen.findByRole("heading", { name: "Máy chủ đã xác nhận thanh toán" })).toBeInTheDocument();
    expect(screen.getByText("Đã thanh toán")).toBeInTheDocument();
    expect(calls).toHaveLength(3);
    expect(calls[0].url).toBe("/api/v1/storefront/payments/status?reference=123456789012345");
    expect(calls[0].headers.has("Authorization")).toBe(false);
  });

  it("shows a PayOS cancellation without polling, and an unknown reference", async () => {
    const calls = mockApi((call) => {
      if (call.url === "/api/v1/storefront/payments/status?reference=222") return status("UNPAID");
      if (call.url === "/api/v1/storefront/payments/status?reference=333") return problem(404, "RESOURCE_NOT_FOUND");
      return undefined;
    });
    const cancelled = render(<LivePaymentStatus search="?code=00&orderCode=222&cancel=true" pollIntervalMs={5}
      onOpenOrders={vi.fn()} onContinueShopping={vi.fn()} />);
    expect(await screen.findByRole("heading", { name: "Bạn đã hủy thanh toán" })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(calls).toHaveLength(1);
    cancelled.unmount();

    render(<LivePaymentStatus search="?reference=333" onOpenOrders={vi.fn()} onContinueShopping={vi.fn()} />);
    expect(await screen.findByRole("heading", { name: "Không tìm thấy giao dịch thanh toán" })).toBeInTheDocument();
  });

  it("stops after the time limit and checks again on Kiểm tra lại", async () => {
    let paid = false;
    const calls = mockApi((call) => (call.path === "/api/v1/storefront/payments/status" ? status(paid ? "PAID" : "UNPAID") : undefined));
    const openOrders = vi.fn();
    render(<LivePaymentStatus search="?reference=123456789012345" pollIntervalMs={5} pollLimitMs={15}
      onOpenOrders={openOrders} onContinueShopping={vi.fn()} />);

    expect(await screen.findByRole("heading", { name: "Chưa nhận được xác nhận thanh toán" })).toBeInTheDocument();
    expect(calls).toHaveLength(3);
    paid = true;
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra lại" }));
    expect(await screen.findByRole("heading", { name: "Máy chủ đã xác nhận thanh toán" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Xem đơn hàng của tôi" }));
    expect(openOrders).toHaveBeenCalledTimes(1);
  });

  it("is a live, private storefront page instead of a demo-only route", async () => {
    mockApi((call) => (call.path === "/api/v1/storefront/payments/status" ? status("PAID") : undefined));
    window.history.replaceState(null, "", "/payment-status?reference=123456789012345");
    render(<StorefrontApp initialPath="/payment-status" />);

    expect(await screen.findByRole("heading", { name: "Máy chủ đã xác nhận thanh toán" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Đặt giao hoa tận nơi" })).not.toBeInTheDocument();
    expect(privateStorefrontPaths).toContain("/payment-status");
    expect(getStorefrontSeo("/payment-status")).toMatchObject({ title: "Trạng thái thanh toán | FlowerChain", path: null });
  });
});

describe("TASK-044: Turnstile bot protection on sign-in and registration", () => {
  const customer = {
    accessToken: "test-customer-token", expiresInSeconds: 600,
    customer: { id: "c-44", email: "customer@example.test", fullName: "Test Customer", phone: "0900000000" },
  };

  function signInCustomer() {
    fill("Email", "customer@example.test");
    fill("Mật khẩu", "test-pass-123");
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
  }

  it("renders no widget and sends no token header when Turnstile is off", async () => {
    const calls = mockApi((call) => turnstileOff(call)
      ?? (call.path === "/api/v1/storefront/auth/login" ? json(customer) : undefined));
    const onAuthenticated = vi.fn();
    render(<LiveCustomerAuthForm onAuthenticated={onAuthenticated} />);
    await waitFor(() => expect(calls.some(({ path }) => path === "/api/v1/public/turnstile")).toBe(true));

    signInCustomer();
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
    expect(document.head.querySelector(`script[src="${TURNSTILE_SCRIPT_URL}"]`)).toBeNull();
    const login = calls.find(({ path }) => path === "/api/v1/storefront/auth/login");
    expect(login?.headers.has(TURNSTILE_HEADER)).toBe(false);
  });

  it("blocks sign-in until the challenge is solved, sends the token once, and explains a rejected token", async () => {
    const { api, rendered } = fakeTurnstile();
    window.turnstile = api;
    const calls = mockApi((call) => turnstileOn(call)
      ?? (call.path === "/api/v1/storefront/auth/login" ? problem(400, "BOT_VERIFICATION_FAILED") : undefined));
    render(<LiveCustomerAuthForm onAuthenticated={vi.fn()} />);

    expect(await screen.findByRole("group", { name: "Xác minh chống bot" })).toBeInTheDocument();
    await waitFor(() => expect(rendered).toHaveLength(1));
    expect(rendered[0]).toMatchObject({ sitekey: "test-site-key", language: "vi" });

    signInCustomer();
    expect(await screen.findByRole("alert")).toHaveTextContent("Vui lòng hoàn tất bước xác minh chống bot trước khi tiếp tục.");
    expect(calls.some(({ path }) => path === "/api/v1/storefront/auth/login")).toBe(false);

    act(() => rendered[0].callback("token-1"));
    signInCustomer();
    expect(await screen.findByText(/Bước xác minh chống bot chưa thành công hoặc đã hết hạn/)).toBeInTheDocument();
    expect(screen.getByText("Mã lỗi: BOT_VERIFICATION_FAILED (400)")).toBeInTheDocument();
    const logins = calls.filter(({ path }) => path === "/api/v1/storefront/auth/login");
    expect(logins).toHaveLength(1);
    expect(logins[0].headers.get(TURNSTILE_HEADER)).toBe("token-1");
    // The token is single-use: the widget is reset and the old token is not sent again.
    await waitFor(() => expect(api.reset).toHaveBeenCalledWith("widget-1"));
    signInCustomer();
    expect(await screen.findByText("Vui lòng hoàn tất bước xác minh chống bot trước khi tiếp tục.")).toBeInTheDocument();
    expect(calls.filter(({ path }) => path === "/api/v1/storefront/auth/login")).toHaveLength(1);
  });

  it("does not hold a sign-in forever when the Turnstile settings are slow: it sends without a token and the server decides", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const calls = mockApi((call) => {
        if (call.path === "/api/v1/public/turnstile") return new Promise<Response>(() => undefined);
        return call.path === "/api/v1/storefront/auth/login" ? json(customer) : undefined;
      });
      const onAuthenticated = vi.fn();
      render(<LiveCustomerAuthForm onAuthenticated={onAuthenticated} />);
      signInCustomer();
      await act(async () => { await vi.advanceTimersByTimeAsync(TURNSTILE_SETTINGS_WAIT_MS - 100); });
      expect(calls.some(({ path }) => path === "/api/v1/storefront/auth/login")).toBe(false);
      await act(async () => { await vi.advanceTimersByTimeAsync(100); });
      vi.useRealTimers();
      await waitFor(() => expect(onAuthenticated).toHaveBeenCalledTimes(1));
      const login = calls.find(({ path }) => path === "/api/v1/storefront/auth/login");
      expect(login?.headers.has(TURNSTILE_HEADER)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("loads Cloudflare's script once, with explicit rendering, when Turnstile is on", async () => {
    mockApi(turnstileOn);
    render(<LiveCustomerAuthForm onAuthenticated={vi.fn()} />);
    await screen.findByRole("group", { name: "Xác minh chống bot" });
    const scripts = () => document.head.querySelectorAll(`script[src="${TURNSTILE_SCRIPT_URL}"]`);
    await waitFor(() => expect(scripts()).toHaveLength(1));
    expect(TURNSTILE_SCRIPT_URL).toBe("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit");

    const { api, rendered } = fakeTurnstile();
    window.turnstile = api;
    act(() => {
      scripts()[0].dispatchEvent(new Event("load"));
    });
    await waitFor(() => expect(rendered).toHaveLength(1));
    expect(rendered[0].sitekey).toBe("test-site-key");
    expect(scripts()).toHaveLength(1);
  });

  it("sends the token from the customer registration in the live checkout", async () => {
    const { api, rendered } = fakeTurnstile();
    window.turnstile = api;
    const calls = mockApi((call) => turnstileOn(call)
      ?? (call.path === "/api/v1/storefront/auth/register" ? json(customer, 201) : undefined));
    const cart: LiveCartController = {
      items: [], totalCount: 0, subtotal: 0, addItem: vi.fn(), setQuantity: vi.fn(), removeItem: vi.fn(), clear: vi.fn(),
    };
    render(<LiveDeliveryOrder cart={cart} />);
    fireEvent.click(screen.getByRole("button", { name: "Tạo tài khoản" }));
    await waitFor(() => expect(rendered.length).toBeGreaterThan(0));
    fill("Email", "customer@example.test");
    fill("Mật khẩu", "test-pass-123");
    fill("Họ và tên", "Test Customer");
    fill("Số điện thoại", "0900000000");
    fireEvent.click(screen.getByRole("button", { name: "Đăng ký" }));
    expect(await screen.findByText("Vui lòng hoàn tất bước xác minh chống bot trước khi tiếp tục.")).toBeInTheDocument();

    act(() => rendered[rendered.length - 1].callback("token-reg"));
    fill("Mật khẩu", "test-pass-123");
    fireEvent.click(screen.getByRole("button", { name: "Đăng ký" }));
    expect(await screen.findByText("Đang đăng nhập: Test Customer")).toBeInTheDocument();
    const register = calls.filter(({ path }) => path === "/api/v1/storefront/auth/register");
    expect(register).toHaveLength(1);
    expect(register[0].headers.get(TURNSTILE_HEADER)).toBe("token-reg");
    expect(register[0].body).toEqual({ email: "customer@example.test", password: "test-pass-123", fullName: "Test Customer", phone: "0900000000" });
  });

  it.each([
    ["the live delivery desk", () => <LiveDeliveryDesk />, "Email"],
    ["the live operations workspace", () => <LiveAdminOperations />, "Email nhân viên"],
  ])("sends the token from the staff sign-in in %s", async (_name, view, emailLabel) => {
    const { api, rendered } = fakeTurnstile();
    window.turnstile = api;
    const calls = mockApi((call) => {
      const off = turnstileOn(call);
      if (off) return off;
      if (call.path === "/api/v1/admin/auth/login") {
        return json({ accessToken: "test-staff", expiresInSeconds: 600, staff: {
          fullName: "Test Manager", roles: ["BRANCH_MANAGER"], globalAccess: false, authorizedBranchIds: [] } });
      }
      if (call.path === "/api/v1/admin/orders") return json({ items: [], page: 0, size: 20, totalPages: 0, totalElements: 0 });
      return call.method === "GET" ? json([]) : undefined;
    });
    render(view());
    await waitFor(() => expect(rendered).toHaveLength(1));
    fill(emailLabel, "staff@example.test");
    fill("Mật khẩu", "test-only-password");
    act(() => rendered[0].callback("staff-token"));
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => expect(calls.some(({ path }) => path === "/api/v1/admin/auth/login")).toBe(true));
    const login = calls.find(({ path }) => path === "/api/v1/admin/auth/login");
    expect(login?.headers.get(TURNSTILE_HEADER)).toBe("staff-token");
    // Signed in: the sign-in form and its challenge are removed from the page.
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith("widget-1"));
    expect(screen.queryByTestId("turnstile-widget")).not.toBeInTheDocument();
  });

  it("explains a rejected staff token and asks Cloudflare for a new challenge", async () => {
    const { api, rendered } = fakeTurnstile();
    window.turnstile = api;
    mockApi((call) => turnstileOn(call)
      ?? (call.path === "/api/v1/admin/auth/login" ? problem(400, "BOT_VERIFICATION_REQUIRED") : undefined));
    render(<LiveDeliveryDesk />);
    await waitFor(() => expect(rendered).toHaveLength(1));
    fill("Email", "staff@example.test");
    fill("Mật khẩu", "test-only-password");
    act(() => rendered[0].callback("staff-token"));
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Hoàn tất bước xác minh chống bot rồi đăng nhập lại. (Mã lỗi: BOT_VERIFICATION_REQUIRED)");
    await waitFor(() => expect(api.reset).toHaveBeenCalledWith("widget-1"));
  });
});

describe("TASK-044: Ahamove courier dispatch on the live delivery desk", () => {
  const branchId = "44444444-1111-4000-8000-000000000001";
  const order = {
    id: "44444444-1111-4000-8000-000000000002", orderNumber: "ORD-T44", customerId: "c-1",
    processingBranchId: branchId, fulfilmentType: "DELIVERY", status: "READY_FOR_DELIVERY", paymentMethod: "COD",
    paymentStatus: "UNPAID", itemsSubtotal: "200000.00", deliveryFee: "35000.00", discountAmount: "0.00",
    totalAmount: "235000.00", currencyCode: "VND", recipientName: "Test Recipient", recipientPhone: "0900000001",
    deliveryStreetAddress: "Test Street", deliveryDistrict: "Test District", deliveryCity: "Test City",
    lines: [], createdAt: "2026-12-09T02:00:00Z", updatedAt: "2026-12-09T02:00:00Z",
  };
  const deliveryPath = `/api/v1/admin/orders/${order.id}/delivery`;
  const dispatchPath = `${deliveryPath}/dispatch-courier`;
  const booked = {
    orderId: order.id, fulfilmentType: "DELIVERY", assignedDeliveryStaffId: null, courierName: "Ahamove",
    trackingReference: "AHM-778899", handoverNote: null, dispatchedAt: null, completedAt: null, updatedAt: "2026-12-09T02:05:00Z",
  };

  function deskRoutes(orderOverride: Record<string, unknown>, dispatch: (call: Call) => Response | Promise<Response>) {
    let dispatched = false;
    return (call: Call) => {
      switch (call.path) {
        case "/api/v1/public/turnstile":
          return json({ enabled: false, siteKey: null });
        case "/api/v1/admin/auth/login":
          return json({ accessToken: "test-staff", expiresInSeconds: 600, staff: {
            fullName: "Test Branch Manager", roles: ["BRANCH_MANAGER"], globalAccess: false, authorizedBranchIds: [branchId] } });
        case "/api/v1/admin/branches":
          return json([{ id: branchId, name: "Test live branch", district: "Test District", city: "Test City" }]);
        case "/api/v1/admin/orders":
          return json({ items: [{ ...order, ...orderOverride }], page: 0, size: 20, totalPages: 1, totalElements: 1 });
        case deliveryPath:
          return dispatched ? json(booked) : json({ status: 404 }, 404);
        case dispatchPath:
          expect(call.method).toBe("POST");
          expect(call.headers.get("Authorization")).toBe("Bearer test-staff");
          return Promise.resolve(dispatch(call)).then((response) => {
            if (response.ok) dispatched = true;
            return response;
          });
        default:
          return undefined;
      }
    };
  }

  async function openOrder() {
    render(<LiveDeliveryDesk />);
    fill("Email", "staff@example.test");
    fill("Mật khẩu", "test-only-password");
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    fireEvent.click(await screen.findByRole("button", { name: /ORD-T44/ }));
    await screen.findByText("Đặt giao với đơn vị vận chuyển, rồi lưu mã vận đơn vào FlowerChain.");
  }

  it.each([
    ["DISPATCHED", "Đã gọi shipper Ahamove. Mã vận đơn: AHM-778899.", true],
    ["ALREADY_DISPATCHED", "Đơn này đã được đặt shipper Ahamove trước đó. Mã vận đơn: AHM-778899.", true],
    ["MANUAL_BOOKING_REQUIRED", "Chưa cấu hình Ahamove: hãy đặt shipper thủ công và nhập mã vận đơn.", false],
  ] as const)("posts once and shows %s", async (status, text, reloads) => {
    let release: (response: Response) => void = () => undefined;
    const answer = new Promise<Response>((resolve) => { release = resolve; });
    const calls = mockApi(deskRoutes({}, () => answer));
    await openOrder();

    const button = screen.getByRole("button", { name: "Gọi shipper (Ahamove)" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "Đang gọi shipper…" })).toBeDisabled();
    release(json({
      orderId: order.id, courierProvider: status === "MANUAL_BOOKING_REQUIRED" ? "Manual/Local" : "Ahamove",
      trackingReference: status === "MANUAL_BOOKING_REQUIRED" ? "MANUAL-1" : "AHM-778899",
      status, liveApiDispatched: status === "DISPATCHED",
    }));

    expect(await screen.findByTestId("courier-dispatch-feedback")).toHaveTextContent(text);
    expect(calls.filter(({ path }) => path === dispatchPath)).toHaveLength(1);
    if (reloads) {
      // The delivery record is read again, so the courier and its tracking reference show in the form.
      await waitFor(() => expect((screen.getByLabelText("Mã vận đơn") as HTMLInputElement).value).toBe("AHM-778899"));
      expect(screen.getByLabelText("Tên đơn vị vận chuyển")).toHaveValue("Ahamove");
      expect(calls.filter(({ path }) => path === deliveryPath)).toHaveLength(2);
    } else {
      expect(screen.queryByText("MANUAL-1", { exact: false })).not.toBeInTheDocument();
      expect(calls.filter(({ path }) => path === deliveryPath)).toHaveLength(1);
    }
    expect(screen.getByRole("button", { name: "Gọi shipper (Ahamove)" })).toBeEnabled();
  });

  it("shows the server's ORDER_NOT_DISPATCHABLE refusal in Vietnamese", async () => {
    mockApi(deskRoutes({}, () => problem(409, "ORDER_NOT_DISPATCHABLE")));
    await openOrder();
    fireEvent.click(screen.getByRole("button", { name: "Gọi shipper (Ahamove)" }));
    expect(await screen.findByTestId("courier-dispatch-feedback")).toHaveTextContent(
      "Chưa gọi được shipper: đơn đã hủy, đã hoàn thành, hoặc là đơn thanh toán trực tuyến chưa được thanh toán. (Mã lỗi: ORDER_NOT_DISPATCHABLE)");
  });

  it("offers no courier booking for a cancelled order", async () => {
    mockApi(deskRoutes({ status: "CANCELLED" }, () => json({})));
    render(<LiveDeliveryDesk />);
    fill("Email", "staff@example.test");
    fill("Mật khẩu", "test-only-password");
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
    fireEvent.click(await screen.findByRole("button", { name: /ORD-T44/ }));
    expect(await screen.findByRole("heading", { name: "Đơn hàng ORD-T44" })).toBeInTheDocument();
    await screen.findByText("Chỉ sửa được mã vận đơn khi đơn ở trạng thái Sẵn sàng giao hoặc Đang giao.");
    expect(screen.queryByRole("button", { name: "Gọi shipper (Ahamove)" })).not.toBeInTheDocument();
  });
});
