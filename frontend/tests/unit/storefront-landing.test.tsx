import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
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

function stubBranchApi(...responses: Array<() => Response>) {
  const calls: Array<{ url: string; authorization: string | null }> = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url !== "/api/v1/storefront/branches") return json({ title: "Not found", status: 404 }, 404);
    calls.push({ url, authorization: new Headers(init?.headers).get("Authorization") });
    const next = responses[Math.min(calls.length - 1, responses.length - 1)];
    return next();
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

describe("TEST-030: storefront landing page", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, "", "/");
  });

  it("explains delivery with confirmed facts only", () => {
    stubBranchApi(() => json(liveShops));
    render(<StorefrontApp />);

    const delivery = screen.getByTestId("landing-delivery-steps");
    expect(within(delivery).getByRole("heading", { level: 2 })).toHaveTextContent("How delivery works");
    const steps = within(delivery).getAllByRole("listitem");
    expect(steps).toHaveLength(4);
    expect(steps[1]).toHaveTextContent("nearest FlowerChain shop that has every item in stock"); // REQ-014
    expect(steps[2]).toHaveTextContent("confirm the total before you order"); // live quote confirmation
    expect(steps[3]).toHaveTextContent("Pay in cash when your flowers arrive"); // REQ-018
    expect(within(delivery).getByRole("link", { name: /Order delivery/ })).toHaveAttribute("href", "/order-delivery");
    // Delivery times and fees are not decided yet, so the page must not promise them.
    expect(delivery.textContent).not.toMatch(/same[- ]day|free delivery|within \d+ hours?|guarantee/i);
  });

  it("lists the live shops from the public API without a customer token", async () => {
    const calls = stubBranchApi(() => json(liveShops));
    render(<StorefrontApp />);

    const shops = screen.getByTestId("landing-shops");
    expect(within(shops).getByText("Loading our shops…")).toBeInTheDocument();
    const rows = await within(shops).findAllByTestId("landing-shop");

    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("FlowerChain Quận 1");
    expect(rows[0]).toHaveTextContent("12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh");
    expect(rows[0]).toHaveTextContent("Open 07:00–21:00");
    expect(within(rows[0]).getByRole("link", { name: "0900 000 001" })).toHaveAttribute("href", "tel:0900000001");
    expect(within(shops).getByText("2 shops in 2 cities")).toBeInTheDocument();
    expect(calls).toEqual([{ url: "/api/v1/storefront/branches", authorization: null }]);
  });

  it("shows an error with a working retry when the shop list cannot load", async () => {
    const calls = stubBranchApi(
      () => json({ title: "Internal server error", status: 500, detail: "Reference req_1" }, 500),
      () => json(liveShops),
    );
    render(<StorefrontApp />);

    const shops = screen.getByTestId("landing-shops");
    expect(await within(shops).findByText("Shops unavailable")).toBeInTheDocument();
    expect(shops).not.toHaveTextContent("req_1");

    fireEvent.click(within(shops).getByRole("button", { name: "Try again" }));

    expect(await within(shops).findAllByTestId("landing-shop")).toHaveLength(2);
    expect(calls).toHaveLength(2);
  });

  it("uses the same live list on the branches page, without internal IDs or demo branches", async () => {
    stubBranchApi(() => json(liveShops));
    window.history.replaceState(null, "", "/branches");
    render(<StorefrontApp />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Our flower shops");
    expect(await screen.findAllByTestId("landing-shop")).toHaveLength(2);
    expect(document.body).not.toHaveTextContent("REQ-001");
    expect(screen.queryByTestId("branch-selector-select")).not.toBeInTheDocument();
  });
});
