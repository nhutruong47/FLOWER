import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { StorefrontApp } from "../../storefront/src/StorefrontApp";
import { AdminApp } from "../../admin/src/AdminApp";

describe("FlowerChain UI Acceptance Criteria (UI-AC-01 to UI-AC-11)", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));
  it("UI-AC-02 & TEST-019: Storefront updates branch prices and stock immediately when switching branches", () => {
    // Demo data: outside demo mode the homepage shows live bouquets (TEST-032).
    window.history.replaceState(null, "", "/?demo=1");
    render(<StorefrontApp />);

    // Default branch is FlowerChain Quận 1 (RRB-01 is 450.000 ₫, 12 available)
    expect(screen.getByTestId("product-price-RRB-01")).toHaveTextContent("450.000 ₫");
    expect(screen.getByTestId("product-stock-RRB-01")).toHaveTextContent("Còn 12 tại chi nhánh này");

    // Switch browsing branch to FlowerChain Bình Thạnh (RRB-01 is 470.000 ₫, 8 available)
    const selector = screen.getByTestId("branch-selector-select");
    fireEvent.change(selector, {
      target: { value: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeee0002" },
    });

    expect(screen.getByTestId("product-price-RRB-01")).toHaveTextContent("470.000 ₫");
    expect(screen.getByTestId("product-stock-RRB-01")).toHaveTextContent("Còn 8 tại chi nhánh này");
  });

  it("UI-AC-03, UI-AC-04 & TEST-015/019: Delivery checkout auto-allocates branch and enforces price reconciliation confirmation when branch price differs", () => {
    window.history.replaceState(null, "", "/?demo=1");
    render(<StorefrontApp />);

    // Navigate to Cart -> Checkout while browsing District 1 prices (450.000 ₫)
    fireEvent.click(screen.getByTestId("open-bag-btn"));
    fireEvent.click(screen.getByTestId("proceed-to-checkout-btn"));

    // Select delivery coordinates near Binh Thanh Branch (where RRB-01 is 470.000 ₫)
    fireEvent.change(screen.getByTestId("delivery-zone-preset-select"), {
      target: { value: "NEAR_BT" },
    });

    // Server quote allocates FlowerChain Bình Thạnh and flags priceChangedFromBrowsingBranch
    expect(screen.getByTestId("allocated-processing-branch")).toHaveTextContent(
      "FlowerChain Bình Thạnh"
    );
    expect(screen.getByTestId("checkout-price-reconciliation-notice")).toBeInTheDocument();

    // Place order button is disabled until the customer confirms the updated branch price total
    const placeBtn = screen.getByTestId("place-order-submit-btn");
    expect(placeBtn).toBeDisabled();

    fireEvent.click(screen.getByTestId("confirm-updated-branch-price-checkbox"));
    expect(placeBtn).not.toBeDisabled();

    // Place online order -> UI-AC-06: lands on awaiting server webhook verification screen (not marked paid by redirect)
    fireEvent.click(placeBtn);
    expect(screen.getByTestId("payment-webhook-verification-box")).toHaveTextContent(
      "Đang chờ máy chủ xác nhận thanh toán"
    );
    expect(screen.getByTestId("payment-webhook-verification-box")).toHaveTextContent("Chưa thanh toán");
  });

  it("TEST-021: Direct checkout with an empty bag does not offer an order submission", () => {
    window.history.replaceState(null, "", "/?demo=1");
    render(<StorefrontApp />);

    fireEvent.click(screen.getByTestId("open-bag-btn"));
    fireEvent.click(screen.getByRole("button", { name: "−" }));
    fireEvent.click(screen.getByRole("button", { name: "−" }));
    expect(screen.getByText("Giỏ hàng của bạn đang trống")).toBeInTheDocument();

    const bagUrl = window.location.href;
    try {
      window.history.replaceState(null, "", "/checkout?demo=1");
      fireEvent(window, new PopStateEvent("popstate"));

      expect(screen.getByText("Giỏ hàng của bạn đang trống")).toBeInTheDocument();
      expect(screen.queryByTestId("place-order-submit-btn")).not.toBeInTheDocument();
    } finally {
      window.history.replaceState(null, "", bagUrl);
    }
  });

  it("UI-AC-07 & UI-AC-08: Admin enforces server-locked branch scope (REQ-011/012) and blocks negative stock deductions (REQ-007)", () => {
    render(<AdminApp />);

    // Switch persona to Branch A Manager (District 1 only)
    fireEvent.change(screen.getByTestId("staff-persona-select"), {
      target: { value: "BRANCH_A_MANAGER" },
    });

    expect(screen.getByTestId("locked-branch-scope-badge")).toHaveTextContent(
      "FlowerChain Quận 1"
    );

    // Attempt cross-branch access to Thao Dien Branch -> renders 403 BRANCH_ACCESS_DENIED ProblemAlertBanner
    fireEvent.click(screen.getByTestId("simulate-cross-branch-attempt-btn"));
    expect(screen.getByTestId("problem-alert-banner")).toHaveTextContent("BRANCH_ACCESS_DENIED");

    // Navigate to Spoilage & Adjustments (UI-AC-08: District 1 has 12 units of RRB-01)
    fireEvent.click(screen.getByTestId("admin-nav-spoilage"));
    const qtyInput = screen.getByTestId("spoilage-deduction-input");
    fireEvent.change(qtyInput, { target: { value: "25" } });

    expect(screen.getByTestId("resulting-stock-preview")).toHaveTextContent(
      "Resulting available stock: -13"
    );
    expect(screen.getByTestId("submit-spoilage-btn")).toBeDisabled();
  });

  it("Switching from head office to inventory staff clears the finance view and limits navigation", () => {
    render(<AdminApp />);

    fireEvent.click(screen.getByTestId("admin-nav-payments"));
    expect(screen.getByRole("heading", { name: "Thanh toán & hoàn tiền" })).toBeInTheDocument();

    fireEvent.change(screen.getByTestId("staff-persona-select"), {
      target: { value: "BRANCH_B_INVENTORY" },
    });

    expect(screen.getByRole("heading", { name: "Tổng quan kho" })).toBeInTheDocument();
    expect(screen.getByTestId("locked-branch-scope-badge")).toHaveTextContent("FlowerChain Bình Thạnh");
    expect(screen.getByTestId("admin-nav-goods-receipts")).toBeInTheDocument();
    expect(screen.queryByTestId("admin-nav-payments")).not.toBeInTheDocument();
    expect(screen.queryByTestId("admin-nav-staff")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Thanh toán & hoàn tiền" })).not.toBeInTheDocument();
  });
});
