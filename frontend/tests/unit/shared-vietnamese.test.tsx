import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import {
  Button,
  DEMO_BRANCHES,
  DEMO_ORDERS,
  OrderSnapshotReceiptTable,
  OrderStatusTimeline,
  ProblemAlertBanner,
  VND_SPACE,
  formatDateRangeVi,
  formatDateTimeVi,
  formatDateVi,
  formatTimeVi,
  formatVnd,
  fulfilmentLabel,
  getStorefrontProductsForBranch,
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  validationMessage,
  type OrderStatus,
  type PaymentStatus,
  type ProblemDetail,
} from "@flowerchain/shared";

// TASK-032: the shared package formats money, dates and labels in Vietnamese.
const NBSP = String.fromCharCode(0x00a0);

function problem(overrides: Partial<ProblemDetail>): ProblemDetail {
  return {
    type: "https://flowerchain.com/problems/test",
    title: "English title from the server",
    status: 400,
    detail: "English detail from the server",
    timestamp: "2026-12-02T00:00:00Z",
    ...overrides,
  };
}

describe("TASK-032: shared Vietnamese formatting and labels", () => {
  it("formats VND with dot separators and a no-break space before the dong sign", () => {
    expect(VND_SPACE).toBe(NBSP);
    expect(formatVnd("450000.00")).toBe(`450.000${NBSP}₫`);
    expect(formatVnd(1_250_000)).toBe(`1.250.000${NBSP}₫`);
    expect(formatVnd(0)).toBe(`0${NBSP}₫`);
    expect(formatVnd(-13_000)).toBe(`-13.000${NBSP}₫`);
    expect(formatVnd("not a number")).toBe(`0${NBSP}₫`);
  });

  it("formats dates and times in Vietnam time, day first, on a 24-hour clock", () => {
    const orderTime = "2026-11-24T08:30:00Z"; // 15:30 in Ho Chi Minh City (UTC+7)
    expect(formatDateTimeVi(orderTime)).toBe("24/11/2026 15:30");
    expect(formatDateTimeVi(orderTime, { withYear: false })).toBe("24/11 15:30");
    expect(formatDateVi(orderTime)).toBe("24/11/2026");
    expect(formatTimeVi("2026-11-24T17:05:00Z")).toBe("00:05");
    expect(formatDateRangeVi("2026-11-01T00:00:00Z", "2026-11-24T23:59:59Z", { timeZone: "UTC" })).toBe("01/11 – 24/11/2026");
    expect(formatDateRangeVi("2025-12-15T00:00:00Z", "2026-01-10T00:00:00Z")).toBe("15/12/2025 – 10/01/2026");
    expect(formatDateTimeVi("not a date")).toBe("—");
  });

  it("labels order, payment and fulfilment values with the glossary terms", () => {
    const orderLabels: Record<OrderStatus, string> = {
      PENDING_PAYMENT: "Chờ thanh toán",
      CONFIRMED: "Đã xác nhận",
      PREPARING: "Đang chuẩn bị",
      READY_FOR_DELIVERY: "Sẵn sàng giao",
      OUT_FOR_DELIVERY: "Đang giao",
      READY_FOR_PICKUP: "Sẵn sàng nhận tại cửa hàng",
      COMPLETED: "Hoàn thành",
      CANCELLED: "Đã hủy",
    };
    for (const [status, label] of Object.entries(orderLabels)) {
      expect(orderStatusLabel(status as OrderStatus)).toBe(label);
    }
    const paymentLabels: Record<PaymentStatus, string> = {
      UNPAID: "Chưa thanh toán",
      PAID: "Đã thanh toán",
      PARTIALLY_REFUNDED: "Đã hoàn một phần",
      REFUNDED: "Đã hoàn tiền",
    };
    for (const [status, label] of Object.entries(paymentLabels)) {
      expect(paymentStatusLabel(status as PaymentStatus)).toBe(label);
    }
    expect(fulfilmentLabel("DELIVERY")).toBe("Giao tận nơi");
    expect(fulfilmentLabel("PICKUP")).toBe("Nhận tại cửa hàng");
    expect(paymentMethodLabel("COD")).toBe("Thanh toán khi nhận hàng (COD)");
  });

  it("shows a known Problem in Vietnamese and keeps its code and reference for support", () => {
    const onDismiss = vi.fn();
    render(
      <ProblemAlertBanner
        problem={problem({ status: 403, errorCode: "BRANCH_ACCESS_DENIED", requestId: "req_403" })}
        onDismiss={onDismiss}
      />
    );
    const banner = screen.getByTestId("problem-alert-banner");
    expect(banner).toHaveTextContent("Không có quyền với chi nhánh này");
    expect(banner).toHaveTextContent("Tài khoản này không được phân quyền xem hoặc thay đổi dữ liệu của chi nhánh này.");
    expect(banner).toHaveTextContent("Mã lỗi: BRANCH_ACCESS_DENIED (403)");
    expect(banner).toHaveTextContent("Mã tham chiếu: req_403");
    expect(banner).not.toHaveTextContent("English");

    fireEvent.click(within(banner).getByRole("button", { name: "Đóng thông báo lỗi" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("falls back to a Vietnamese message by HTTP status for an unknown code, and accepts a caller's own text", () => {
    const { rerender } = render(<ProblemAlertBanner problem={problem({ status: 500, errorCode: "SOMETHING_NEW" })} />);
    const banner = screen.getByTestId("problem-alert-banner");
    expect(banner).toHaveTextContent("Hệ thống đang gặp sự cố");
    expect(banner).toHaveTextContent("Mã lỗi: SOMETHING_NEW (500)");
    expect(banner).not.toHaveTextContent("English");

    rerender(<ProblemAlertBanner problem={problem({ status: 502 })} />);
    expect(screen.getByTestId("problem-alert-banner")).toHaveTextContent("Mã lỗi: HTTP 502");

    rerender(
      <ProblemAlertBanner
        problem={problem({ status: 409, errorCode: "INVENTORY_INSUFFICIENT_STOCK" })}
        message="Chỉ còn 12 bó có sẵn, không thể trừ 25."
      />
    );
    expect(screen.getByTestId("problem-alert-banner")).toHaveTextContent("Không đủ hàng có sẵn");
    expect(screen.getByTestId("problem-alert-banner")).toHaveTextContent("Chỉ còn 12 bó có sẵn, không thể trừ 25.");
  });

  it("lists validation field errors with Vietnamese field names and messages", () => {
    render(
      <ProblemAlertBanner
        problem={problem({
          errorCode: "VALIDATION_FAILED",
          errors: {
            recipientName: "must not be blank",
            "items[0].quantity": "must be greater than or equal to 1",
            recipientPhone: "size must be between 8 and 32",
          },
        })}
      />
    );
    const items = within(screen.getByTestId("problem-alert-banner")).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Tên người nhận: Không được để trống.",
      "Số lượng: Phải lớn hơn hoặc bằng 1.",
      "Số điện thoại người nhận: Cần từ 8 đến 32 ký tự.",
    ]);
    expect(validationMessage("Vui lòng nhập tên người nhận")).toBe("Vui lòng nhập tên người nhận");
    expect(validationMessage("Recipient name is required")).toBe("Giá trị chưa hợp lệ.");
  });

  it("translates the visible-character and password-length rules (BUG-018, BUG-020)", () => {
    expect(validationMessage("must contain at least 2 visible characters")).toBe(
      "Cần ít nhất 2 ký tự, không tính khoảng trắng."
    );
    expect(validationMessage("must be at most 72 bytes in UTF-8")).toBe(
      "Quá dài: tối đa 72 byte (khoảng 24 chữ có dấu)."
    );
    expect(validationMessage("size must be between 0 and 150")).toBe("Tối đa 150 ký tự.");
    render(<ProblemAlertBanner problem={problem({ status: 400, errorCode: "EMAIL_TOO_LONG" })} />);
    expect(screen.getByTestId("problem-alert-banner")).toHaveTextContent("Email quá dài");
    expect(screen.getByTestId("problem-alert-banner")).not.toHaveTextContent("English");
  });

  it("explains a refused text-direction control character in Vietnamese (BUG-031)", () => {
    expect(validationMessage("must not contain text-direction control characters")).toBe(
      "Có ký tự ẩn làm đảo chiều chữ. Vui lòng gõ lại thay vì dán."
    );
  });

  it("explains an amount that is too long or has too many decimals in Vietnamese (BUG-024)", () => {
    expect(validationMessage("must be an amount of at most 17 digits and 2 decimals")).toBe(
      "Số tiền chỉ gồm chữ số: tối đa 17 chữ số, có thể thêm dấu chấm và tối đa 2 số lẻ."
    );
    expect(validationMessage("must be less than or equal to 9999.99")).toBe("Phải nhỏ hơn hoặc bằng 9999.99.");
  });

  it("renders the order receipt and status steps in Vietnamese", () => {
    const order = DEMO_ORDERS[0];
    render(
      <>
        <OrderStatusTimeline status="PREPARING" fulfilmentType="DELIVERY" />
        <OrderSnapshotReceiptTable
          orderNumber={order.orderNumber}
          processingBranchName={DEMO_BRANCHES[0].name}
          fulfilmentType={order.fulfilmentType}
          lines={order.lines}
          itemsSubtotal={order.itemsSubtotal}
          deliveryFee={order.deliveryFee}
          totalAmount={order.totalAmount}
        />
      </>
    );
    const receipt = screen.getByTestId("order-snapshot-receipt");
    expect(within(receipt).getByRole("heading", { name: "Đơn hàng ORD-20261124-0001" })).toBeInTheDocument();
    expect(within(receipt).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Sản phẩm", "SKU", "Đơn giá", "Số lượng", "Thành tiền",
    ]);
    expect(receipt).toHaveTextContent("Chi nhánh xử lý: FlowerChain Quận 1");
    expect(receipt).toHaveTextContent("Hình thức nhận hàng: Giao tận nơi");
    expect(receipt).toHaveTextContent("Bó hồng đỏ Đà Lạt");
    expect(receipt).toHaveTextContent("Tạm tính: 900.000 ₫");
    expect(receipt).toHaveTextContent("Phí giao hàng: 35.000 ₫");
    expect(receipt).toHaveTextContent("Tổng cộng: 935.000 ₫");

    expect(screen.getByText("3. Đang chuẩn bị")).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("6. Hoàn thành")).not.toHaveAttribute("aria-current");
  });

  it("shows the Vietnamese busy text on a loading button", () => {
    render(<Button loading>Đặt hàng</Button>);
    expect(screen.getByRole("button", { name: "Đang xử lý…" })).toBeDisabled();
  });

  it("finds demo bouquets with or without Vietnamese diacritics", () => {
    const branchId = DEMO_BRANCHES[0].id;
    const skus = (query: string) => getStorefrontProductsForBranch(branchId, undefined, query).map((p) => p.sku);
    expect(skus("hồng đỏ")).toEqual(["RRB-01"]);
    expect(skus("hong do")).toEqual(["RRB-01"]);
    expect(skus("LAN HO DIEP")).toEqual(["POP-09"]);
    expect(skus("mlv")).toEqual(["MLV-02"]);
  });
});
