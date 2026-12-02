import React from "react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { ApiProblemError } from "@flowerchain/shared";
import { AdminApp } from "../../admin/src/AdminApp";
import { problemMessage } from "../../admin/src/adminLabels";
import { LiveDeliveryDesk } from "../../admin/src/LiveDeliveryDesk";

// TASK-032: the admin app is shown in Vietnamese. Codes sent to and from the API stay unchanged.
describe("Admin app in Vietnamese (TASK-032)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("declares Vietnamese as the page language", () => {
    const html = readFileSync(path.resolve(__dirname, "../../admin/index.html"), "utf8");
    expect(html).toContain('<html lang="vi">');
  });

  it("labels order, payment, stock, transfer and audit codes in Vietnamese", () => {
    render(<AdminApp />);

    fireEvent.click(screen.getByTestId("admin-nav-orders"));
    const orders = within(screen.getByRole("region", { name: "Bảng hàng đợi đơn hàng" }));
    expect(orders.getByText("Đã xác nhận")).toBeInTheDocument();
    expect(orders.getByText("Sẵn sàng nhận tại cửa hàng")).toBeInTheDocument();
    expect(orders.getByText("Giao tận nơi")).toBeInTheDocument();
    expect(orders.getByText("Nhận tại cửa hàng")).toBeInTheDocument();
    expect(orders.getByRole("button", { name: "Bắt đầu chuẩn bị" })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("admin-nav-payments"));
    const payments = within(screen.getByRole("region", { name: "Bảng trạng thái thanh toán" }));
    expect(payments.getAllByText("Đã thanh toán")).toHaveLength(2);

    fireEvent.click(screen.getByTestId("admin-nav-inventory"));
    const ledger = within(screen.getByRole("region", { name: "Bảng sổ biến động kho" }));
    expect(ledger.getByText("Phiếu nhập hàng")).toBeInTheDocument();
    expect(ledger.getByText("Giữ hàng cho đơn")).toBeInTheDocument();
    expect(ledger.getByText("Hoa hỏng")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("admin-nav-transfers"));
    const transfers = within(screen.getByRole("region", { name: "Bảng sổ chuyển kho" }));
    expect(transfers.getByText("Đang vận chuyển")).toBeInTheDocument();
    fireEvent.click(transfers.getByRole("button", { name: "Xác nhận đã nhận TRF-1009" }));
    expect(transfers.getByText("Hoàn thành")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("admin-nav-audit-logs"));
    const audit = within(screen.getByRole("region", { name: "Bảng nhật ký hoạt động" }));
    expect(audit.getByText("Cập nhật giá chi nhánh")).toBeInTheDocument();
    expect(audit.getByText("Thay đổi giá")).toBeInTheDocument();
    expect(audit.getByText("Cổng thanh toán xác nhận đã thanh toán")).toBeInTheDocument();
    expect(audit.getByText("Webhook thanh toán")).toBeInTheDocument();
  });

  it("explains a demo branch denial in Vietnamese and keeps the error code", () => {
    render(<AdminApp />);
    fireEvent.change(screen.getByTestId("staff-persona-select"), { target: { value: "BRANCH_A_MANAGER" } });
    fireEvent.click(screen.getByTestId("simulate-cross-branch-attempt-btn"));

    const banner = screen.getByTestId("problem-alert-banner");
    expect(banner).toHaveTextContent("Không có quyền với chi nhánh");
    expect(banner).toHaveTextContent("BRANCH_ACCESS_DENIED");
  });

  it("maps server error codes to Vietnamese, keeps the code and never shows the English detail", () => {
    const problem = (status: number, errorCode?: string) => new ApiProblemError({
      type: "about:blank", title: "English title", status, detail: "English detail", errorCode,
      timestamp: "2026-12-02T00:00:00Z",
    });
    const fallback = "Không tải được dữ liệu.";

    expect(problemMessage(problem(401, "AUTH_UNAUTHORIZED"), fallback))
      .toBe("Email hoặc mật khẩu không đúng. (Mã lỗi: AUTH_UNAUTHORIZED)");
    expect(problemMessage(problem(403, "BRANCH_ACCESS_DENIED"), fallback))
      .toBe("Bạn không có quyền với chi nhánh của dữ liệu này. (Mã lỗi: BRANCH_ACCESS_DENIED)");
    expect(problemMessage(problem(409, "INVALID_ORDER_TRANSITION"), fallback))
      .toBe("Không thể chuyển đơn sang trạng thái này. Tải lại hàng đợi để xem trạng thái mới nhất. (Mã lỗi: INVALID_ORDER_TRANSITION)");
    // An unknown code gets the generic text; a server error or a response without a code gets the caller's fallback.
    expect(problemMessage(problem(422, "SOMETHING_NEW"), fallback))
      .toBe("Hệ thống không thực hiện được yêu cầu. (Mã lỗi: SOMETHING_NEW)");
    expect(problemMessage(problem(500, "INTERNAL_ERROR"), fallback)).toBe(`${fallback} (Mã lỗi: INTERNAL_ERROR)`);
    expect(problemMessage(problem(404), fallback)).toBe(fallback);
    expect(problemMessage(new TypeError("Failed to fetch"), fallback)).toBe(fallback);
  });

  it("shows a failed staff sign-in in Vietnamese", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      type: "https://flowerchain.com/problems/auth-unauthorized", title: "Unauthorized", status: 401,
      detail: "Invalid email or password.", errorCode: "AUTH_UNAUTHORIZED",
    }), { status: 401, headers: { "Content-Type": "application/problem+json" } })));

    render(<LiveDeliveryDesk />);
    expect(screen.getByRole("heading", { name: "Đăng nhập nhân viên" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "staff@example.test" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "test-only-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Email hoặc mật khẩu không đúng. (Mã lỗi: AUTH_UNAUTHORIZED)");
    expect(alert).not.toHaveTextContent("Invalid email or password");
  });

  it("shows the live delivery order, COD detail and a refused status change in Vietnamese", async () => {
    const branchId = "12345678-3200-4000-8000-000000000001";
    const order = {
      id: "12345678-3200-4000-8000-000000000002", orderNumber: "ORD-TEST-032", customerId: "c-1",
      processingBranchId: branchId, fulfilmentType: "DELIVERY", status: "CONFIRMED", paymentMethod: "COD",
      paymentStatus: "UNPAID", itemsSubtotal: "200000.00", deliveryFee: "35000.00", discountAmount: "0.00",
      totalAmount: "235000.00", currencyCode: "VND", recipientName: "Test Recipient", recipientPhone: "0900000001",
      deliveryStreetAddress: "Test Street", deliveryDistrict: "Test District", deliveryCity: "Test City",
      lines: [], createdAt: "2026-12-02T12:00:00Z", updatedAt: "2026-12-02T12:00:00Z",
    };
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
      status, headers: { "Content-Type": "application/json" },
    });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      switch (url.split("?")[0]) {
        case "/api/v1/admin/auth/login":
          return json({ accessToken: "test-staff", expiresInSeconds: 600, staff: {
            fullName: "Test Branch Manager", roles: ["BRANCH_MANAGER"], globalAccess: false, authorizedBranchIds: [branchId],
          } });
        case "/api/v1/admin/branches":
          return json([{ id: branchId, name: "Test live branch", district: "Test District", city: "Test City" }]);
        case "/api/v1/admin/orders":
          return json({ items: [order], page: 0, size: 20, totalPages: 1, totalElements: 1 });
        case `/api/v1/admin/orders/${order.id}/delivery`:
          return json({ status: 404 }, 404);
        case `/api/v1/admin/orders/${order.id}/status`:
          return json({ title: "Invalid transition", status: 409, detail: "Order is already in status PREPARING.",
            errorCode: "INVALID_ORDER_TRANSITION" }, 409);
        default:
          throw new Error(`Unexpected request ${url}`);
      }
    }));

    render(<LiveDeliveryDesk />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "staff@example.test" } });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), { target: { value: "test-only-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));

    expect(await screen.findByText("Quản lý chi nhánh")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đăng xuất" })).toBeInTheDocument();
    expect(await screen.findByText("1 đơn phù hợp")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /ORD-TEST-032/ }));

    expect(screen.getByRole("heading", { name: "Đơn hàng ORD-TEST-032" })).toBeInTheDocument();
    expect(screen.getByText("Thanh toán khi nhận hàng (COD)")).toBeInTheDocument();
    expect(screen.getByText("Chưa ghi nhận thu tiền")).toBeInTheDocument();
    expect(await screen.findByText(
      "Chỉ sửa được mã vận đơn khi đơn ở trạng thái Sẵn sàng giao hoặc Đang giao."
    )).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu chuẩn bị" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Không thể chuyển đơn sang trạng thái này. Tải lại hàng đợi để xem trạng thái mới nhất. (Mã lỗi: INVALID_ORDER_TRANSITION)"
    );
  });
});
