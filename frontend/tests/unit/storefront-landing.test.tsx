import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { StorefrontApp } from "../../storefront/src/StorefrontApp";

const liveShops = [
  {
    id: "12345678-1234-4123-8123-123456789101", code: "HCM-Q1", name: "FlowerChain Quận 1",
    streetAddress: "12 Nguyễn Huệ", district: "Quận 1", city: "TP. Hồ Chí Minh",
    phone: "0900 000 001", latitude: 10.7744, longitude: 106.7037, operatingHours: "07:00-21:00",
  },
  {
    id: "12345678-1234-4123-8123-123456789102", code: "HN-HK", name: "FlowerChain Hoàn Kiếm",
    streetAddress: "8 Tràng Tiền", district: "Hoàn Kiếm", city: "Hà Nội",
    phone: "0900 000 004", latitude: 21.0245, longitude: 105.8566, operatingHours: "08:00-20:00",
  },
];

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
}

function product(branchId: string, sku: string, name: string, unitPrice: string, availableStock: number) {
  return {
    productId: `${branchId}-${sku}`, sku, name, description: `About ${name}`, imageUrl: `/images/sample/${sku}.webp`,
    unitLabel: "BOUQUET", categoryId: "cat-1", branchId, unitPrice, currencyCode: "VND", availableStock, inStock: availableStock > 0,
  };
}

function productPage(items: unknown[], totalElements = items.length) {
  return { items, page: 0, size: 24, totalElements, totalPages: 1 };
}

type ProductCall = { branchId: string; url: string; authorization: string | null; signal: AbortSignal | null };

/**
 * Routes the public storefront API. Branch-list answers are used in order (the last one repeats).
 * Product answers come from `products(branchId)`, which may return a promise the test resolves later.
 */
function stubStorefrontApi(
  branchResponses: Array<() => Response>,
  products: (branchId: string) => Response | Promise<Response> = () => json(productPage([])),
) {
  const calls: Array<{ url: string; authorization: string | null }> = [];
  const productCalls: ProductCall[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const authorization = new Headers(init?.headers).get("Authorization");
    if (url === "/api/v1/storefront/branches") {
      calls.push({ url, authorization });
      return branchResponses[Math.min(calls.length - 1, branchResponses.length - 1)]();
    }
    const match = /^\/api\/v1\/storefront\/branches\/([^/]+)\/products\?/.exec(url);
    if (match) {
      const branchId = decodeURIComponent(match[1]);
      productCalls.push({ branchId, url, authorization, signal: init?.signal ?? null });
      return products(branchId);
    }
    return json({ title: "Not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, productCalls };
}

function stubBranchApi(...responses: Array<() => Response>) {
  return stubStorefrontApi(responses).calls;
}

const [q1, hk] = liveShops;
const q1Products = [
  product(q1.id, "FC-ORCHID-5", "Lan hồ điệp trắng 5 cành", "1900000.00", 0),
  product(q1.id, "FC-ROSE-RED-12", "Bó hồng đỏ 12 bông", "450000.00", 18),
  product(q1.id, "FC-LILY-WHITE", "Bó ly trắng", "420000.00", 15),
  product(q1.id, "FC-HYD-BLUE", "Bó cẩm tú cầu xanh", "550000.00", 12),
  product(q1.id, "FC-ROSE-RED-24", "Bó hồng đỏ 24 bông", "850000.00", 8),
];
const hkProducts = [product(hk.id, "FC-BASKET-MIX", "Giỏ hồng và ly", "750000.00", 6)];

describe("TEST-030: storefront landing page", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("explains delivery with confirmed facts only", () => {
    stubBranchApi(() => json(liveShops));
    render(<StorefrontApp />);

    const delivery = screen.getByTestId("landing-delivery-steps");
    expect(within(delivery).getByRole("heading", { level: 2 })).toHaveTextContent("Cách chúng tôi giao hoa");
    const steps = within(delivery).getAllByRole("listitem");
    expect(steps).toHaveLength(4);
    expect(steps[1]).toHaveTextContent("cửa hàng FlowerChain gần nhất có đủ mọi món bạn chọn"); // REQ-014
    expect(steps[2]).toHaveTextContent("xác nhận tổng tiền trước khi đặt"); // live quote confirmation
    expect(steps[3]).toHaveTextContent("thanh toán bằng tiền mặt khi hoa được giao tới"); // REQ-018
    expect(within(delivery).getByRole("link", { name: /Đặt giao hoa/ })).toHaveAttribute("href", "/order-delivery");
    // Delivery times and fees are not decided yet, so the page must not promise them
    // (same day, free delivery, within N hours, guarantee).
    expect(delivery.textContent).not.toMatch(/trong ngày|miễn phí|trong vòng \d+ giờ|cam kết|bảo đảm|đảm bảo/i);
  });

  it("lists the live shops from the public API without a customer token", async () => {
    const calls = stubBranchApi(() => json(liveShops));
    render(<StorefrontApp />);

    const shops = screen.getByTestId("landing-shops");
    expect(within(shops).getByText("Đang tải danh sách cửa hàng…")).toBeInTheDocument();
    const rows = await within(shops).findAllByTestId("landing-shop");

    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("FlowerChain Quận 1");
    expect(rows[0]).toHaveTextContent("12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh");
    expect(rows[0]).toHaveTextContent("Mở cửa 07:00–21:00");
    expect(within(rows[0]).getByRole("link", { name: "0900 000 001" })).toHaveAttribute("href", "tel:0900000001");
    expect(within(shops).getByText("2 cửa hàng tại 2 tỉnh/thành")).toBeInTheDocument();
    expect(calls).toEqual([{ url: "/api/v1/storefront/branches", authorization: null }]);
  });

  it("shows an error with a working retry when the shop list cannot load", async () => {
    const calls = stubBranchApi(
      () => json({ title: "Internal server error", status: 500, detail: "Reference req_1" }, 500),
      () => json(liveShops),
    );
    render(<StorefrontApp />);

    const shops = screen.getByTestId("landing-shops");
    expect(await within(shops).findByText("Chưa tải được danh sách cửa hàng")).toBeInTheDocument();
    expect(shops).not.toHaveTextContent("req_1");

    fireEvent.click(within(shops).getByRole("button", { name: "Thử lại" }));

    expect(await within(shops).findAllByTestId("landing-shop")).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  it("uses the same live list on the branches page, without internal IDs or demo branches", async () => {
    stubBranchApi(() => json(liveShops));
    window.history.replaceState(null, "", "/branches");
    render(<StorefrontApp />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Hệ thống cửa hàng");
    expect(await screen.findAllByTestId("landing-shop")).toHaveLength(2);
    expect(document.body).not.toHaveTextContent("REQ-001");
    expect(screen.queryByTestId("branch-selector-select")).not.toBeInTheDocument();
  });

  it("answers ordering questions and closes with the main action, using confirmed facts only", () => {
    stubBranchApi(() => json(liveShops));
    render(<StorefrontApp />);

    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(hero).toHaveTextContent("Thanh toán khi nhận hàng"); // REQ-018
    expect(hero).not.toHaveTextContent("Hồ Chí Minh"); // not a confirmed fact: the live shops are in more than one city

    const faq = screen.getByTestId("landing-faq");
    const answers = within(faq).getAllByRole("listitem");
    expect(answers).toHaveLength(5);
    expect(answers[0]).toHaveTextContent("Bạn trả tiền mặt khi nhận hoa"); // REQ-018
    expect(answers[1]).toHaveTextContent("Cửa hàng FlowerChain gần bạn nhất có đủ mọi món bạn chọn"); // REQ-014
    expect(answers[2]).toHaveTextContent("Mỗi cửa hàng của chúng tôi có bảng giá riêng"); // REQ-004 (B9)
    // No promises that are not decided: same day, free, within N hours, guarantee, refund, card.
    expect(faq.textContent).not.toMatch(/trong ngày|miễn phí|trong vòng \d+ giờ|cam kết|bảo đảm|đảm bảo|hoàn tiền|thẻ/i);

    const closing = screen.getByTestId("landing-closing");
    expect(within(closing).getByRole("heading", { level: 2 })).toHaveTextContent("Hoa từ cửa hàng của chúng tôi, trả tiền mặt tại nhà.");
    expect(within(closing).getByRole("link", { name: /Đặt giao hoa/ })).toHaveAttribute("href", "/order-delivery");
  });

  it("plays the hero entrance once a visit, not again when the visitor comes back to the homepage", async () => {
    stubBranchApi(() => json(liveShops));
    render(<StorefrontApp />);

    fireEvent.click(screen.getAllByRole("link", { name: "Danh mục hoa" })[0]);
    expect(screen.queryByTestId("landing-delivery-steps")).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("link", { name: "Trang chủ FlowerChain" })[0]);

    const hero = screen.getByRole("heading", { level: 1 }).closest("section")!;
    expect(hero).toHaveClass("shop-hero");
    expect(hero).not.toHaveAttribute("data-enter");
  });
});

describe("TEST-032: homepage bouquets come from the live API, and a late answer never shows the wrong shop", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("shows up to four bouquets of the first shop, in-stock first, with its live prices and stock", async () => {
    const { calls, productCalls } = stubStorefrontApi([() => json(liveShops)], (branchId) =>
      json(productPage(branchId === q1.id ? q1Products : hkProducts, branchId === q1.id ? 8 : 1)));
    render(<StorefrontApp />);

    const collection = screen.getByTestId("landing-collection");
    expect(collection).toHaveAttribute("aria-busy", "true");
    const cards = await within(collection).findAllByTestId("live-product");

    expect(cards).toHaveLength(4);
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Bó hồng đỏ 12 bông", "Bó ly trắng", "Bó cẩm tú cầu xanh", "Bó hồng đỏ 24 bông",
    ]); // the out-of-stock orchid is not among the four
    expect(cards[0]).toHaveTextContent("450.000 ₫");
    expect(cards[0]).toHaveTextContent("Còn 18");
    expect(within(cards[0]).getByRole("link", { name: "Đặt Bó hồng đỏ 12 bông" })).toHaveAttribute("href", "/order-delivery");
    expect(within(collection).getByText("Đang hiện 4 trong 8 mẫu hoa tại FlowerChain Quận 1")).toBeInTheDocument();
    expect(collection).toHaveAttribute("aria-busy", "false");
    expect(collection).not.toHaveTextContent(q1.id);

    // One branch-list request serves both the bouquets and the shop list; no customer token is sent.
    expect(calls).toHaveLength(1);
    expect(productCalls).toHaveLength(1);
    expect(productCalls[0]).toMatchObject({ branchId: q1.id, authorization: null });
    expect(productCalls[0].url).toContain("?page=0&size=24");
  });

  it("cancels and ignores the answer for a shop the visitor has already left", async () => {
    let answerQ1: (response: Response) => void = () => undefined;
    const { productCalls } = stubStorefrontApi([() => json(liveShops)], (branchId) =>
      branchId === q1.id
        ? new Promise<Response>((resolve) => { answerQ1 = resolve; })
        : json(productPage(hkProducts)));
    render(<StorefrontApp />);

    const select = await screen.findByTestId("home-shop-select");
    await waitFor(() => expect(productCalls).toHaveLength(1));
    fireEvent.change(select, { target: { value: hk.id } });

    const collection = screen.getByTestId("landing-collection");
    expect(await within(collection).findByText("Giỏ hồng và ly")).toBeInTheDocument();
    expect(productCalls[0].signal?.aborted).toBe(true);

    // The earlier shop answers late: it must not replace the shop on screen.
    await act(async () => {
      answerQ1(json(productPage(q1Products)));
      await Promise.resolve();
    });
    expect(within(collection).queryByText("Bó hồng đỏ 12 bông")).not.toBeInTheDocument();
    expect(within(collection).getByText("Giỏ hồng và ly")).toBeInTheDocument();
    expect(within(collection).getByText("Đang hiện 1 trong 1 mẫu hoa tại FlowerChain Hoàn Kiếm")).toBeInTheDocument();
  });

  it("keeps the chosen shop when the visitor comes back to the homepage, showing its bouquets at once while they refresh", async () => {
    // BUG-010: the page area is remounted on every page change (TASK-030), which reset the shop and reloaded the grid.
    const { productCalls } = stubStorefrontApi([() => json(liveShops)], (branchId) =>
      json(productPage(branchId === q1.id ? q1Products : hkProducts)));
    render(<StorefrontApp />);

    fireEvent.change(await screen.findByTestId("home-shop-select"), { target: { value: hk.id } });
    expect(await screen.findByText("Giỏ hồng và ly")).toBeInTheDocument();
    const callsBefore = productCalls.length;

    fireEvent.click(screen.getAllByRole("link", { name: "Danh mục hoa" })[0]);
    fireEvent.click(screen.getAllByRole("link", { name: "Trang chủ FlowerChain" })[0]);

    // At once, without waiting for the network: the same shop and its last known bouquets.
    expect(screen.getByTestId("home-shop-select")).toHaveValue(hk.id);
    expect(screen.getByText("Giỏ hồng và ly")).toBeInTheDocument();
    // The stock is then refreshed for that shop (the live catalog page makes its own product requests too).
    await waitFor(() => expect(productCalls.slice(callsBefore).some((call) => call.branchId === hk.id)).toBe(true));
  });

  it("shows an error with a working retry when the bouquets cannot load, and says when a shop has none in stock", async () => {
    let attempt = 0;
    stubStorefrontApi([() => json(liveShops)], (branchId) => {
      if (branchId === hk.id) return json(productPage([product(hk.id, "FC-ORCHID-3", "Lan hồ điệp", "1200000.00", 0)]));
      attempt += 1;
      return attempt === 1
        ? json({ title: "Internal server error", status: 500, detail: "Reference req_2" }, 500)
        : json(productPage(q1Products));
    });
    render(<StorefrontApp />);

    const collection = screen.getByTestId("landing-collection");
    expect(await within(collection).findByText("Chưa tải được danh sách hoa")).toBeInTheDocument();
    expect(collection).not.toHaveTextContent("req_2");
    fireEvent.click(within(collection).getByRole("button", { name: "Thử lại" }));
    expect(await within(collection).findAllByTestId("live-product")).toHaveLength(4);

    fireEvent.change(within(collection).getByTestId("home-shop-select"), { target: { value: hk.id } });
    expect(await within(collection).findByText(/Chi nhánh này hiện đã hết hoa/)).toBeInTheDocument();
  });
});
