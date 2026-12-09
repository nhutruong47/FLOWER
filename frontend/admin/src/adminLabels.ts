import {
  ApiProblemError,
  type OrderDetailResponse,
  type OrderStatus,
  type PaymentStatus,
  type StockTransferResponse,
} from "@flowerchain/shared";

// Vietnamese display texts for the codes the API sends (TASK-032). The codes themselves stay in English:
// they are sent back to the API, used in data attributes and shown next to error messages for support.

export const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  PREPARING: "Đang chuẩn bị",
  READY_FOR_DELIVERY: "Sẵn sàng giao",
  OUT_FOR_DELIVERY: "Đang giao",
  READY_FOR_PICKUP: "Sẵn sàng nhận tại cửa hàng",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  UNPAID: "Chưa thanh toán",
  PAID: "Đã thanh toán",
  PARTIALLY_REFUNDED: "Đã hoàn một phần",
  REFUNDED: "Đã hoàn tiền",
};

export const fulfilmentLabels: Record<OrderDetailResponse["fulfilmentType"], string> = {
  DELIVERY: "Giao tận nơi",
  PICKUP: "Nhận tại cửa hàng",
};

export const transferStatusLabels: Record<StockTransferResponse["status"], string> = {
  REQUESTED: "Đã yêu cầu",
  APPROVED: "Đã duyệt",
  IN_TRANSIT: "Đang vận chuyển",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  REJECTED: "Bị từ chối",
};

/** Branch status (ACTIVE, INACTIVE) and staff account status (ACTIVE, DISABLED). */
export const recordStatusLabels: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  INACTIVE: "Tạm ngưng",
  DISABLED: "Đã khóa",
};

/** Every reason code allowed by chk_inv_movements_reason. */
export const movementReasonLabels: Record<string, string> = {
  GOODS_RECEIPT: "Phiếu nhập hàng",
  ORDER_RESERVED: "Giữ hàng cho đơn",
  ORDER_CONFIRMED: "Xuất hàng theo đơn",
  ORDER_RELEASED: "Hủy giữ hàng",
  TRANSFER_OUT: "Chuyển kho đi",
  TRANSFER_IN: "Chuyển kho đến",
  SPOILAGE: "Hoa hỏng",
  DAMAGED: "Hàng bị dập",
  STOCKTAKE_ADJUSTMENT: "Điều chỉnh kho sau kiểm kê",
  RETURN_RESTOCK: "Nhập lại hàng trả",
};

/** Every category allowed by chk_audit_logs_category. */
export const auditCategoryLabels: Record<string, string> = {
  LOGIN: "Đăng nhập",
  ROLE_CHANGE: "Thay đổi vai trò",
  PRICE_CHANGE: "Thay đổi giá",
  ORDER_STATUS: "Trạng thái đơn",
  REFUND: "Hoàn tiền",
  SETTING: "Cài đặt",
};

/** The audit actions the backend records. */
export const auditActionLabels: Record<string, string> = {
  BRANCH_PRICE_UPSERTED: "Cập nhật giá chi nhánh",
  STAFF_CREATED: "Tạo tài khoản nhân viên",
  STAFF_ASSIGNMENTS_UPDATED: "Cập nhật vai trò và chi nhánh của nhân viên",
  STAFF_LOGIN_SUCCESS: "Nhân viên đăng nhập",
  STAFF_LOGIN_FAILURE: "Nhân viên đăng nhập không thành công",
  CUSTOMER_LOGIN_SUCCESS: "Khách hàng đăng nhập",
  CUSTOMER_LOGIN_FAILURE: "Khách hàng đăng nhập không thành công",
  ORDER_PLACED: "Đặt đơn hàng",
  ORDER_PAID_WEBHOOK: "Cổng thanh toán xác nhận đã thanh toán",
  ORDER_STATUS_TRANSITIONED: "Đổi trạng thái đơn",
  ORDER_CANCELLED_BY_CUSTOMER: "Khách hàng hủy đơn",
  ORDER_BRANCH_REASSIGNED: "Đổi chi nhánh xử lý",
  ORDER_REFUND_RECORDED: "Ghi nhận hoàn tiền cho đơn",
  PAYMENT_REFUND_CREATED: "Tạo khoản hoàn tiền",
};

/** Every actor type allowed by chk_audit_logs_actor_type. */
export const actorTypeLabels: Record<string, string> = {
  STAFF: "Nhân viên",
  CUSTOMER: "Khách hàng",
  SYSTEM: "Hệ thống",
  WEBHOOK: "Webhook thanh toán",
};

/** The label for a code; a code without a label is shown as it is, so nothing is hidden. */
export function codeLabel(labels: Record<string, string>, code: string) {
  return Object.hasOwn(labels, code) ? labels[code] : code;
}

/**
 * Vietnamese texts for the Problem Details error codes the admin endpoints return. The server's own
 * `detail` is English, so it is never shown; the code stays visible next to the text.
 * AUTH_UNAUTHORIZED only reaches the screen from sign-in: anywhere else a 401 ends the session instead.
 */
const problemMessages: Record<string, string> = {
  AUTH_UNAUTHORIZED: "Email hoặc mật khẩu không đúng.",
  AUTH_FORBIDDEN_ROLE: "Vai trò của bạn không được phép thực hiện thao tác này.",
  BRANCH_ACCESS_DENIED: "Bạn không có quyền với chi nhánh của dữ liệu này.",
  BRANCH_ID_REQUIRED: "Cần chọn chi nhánh.",
  RESOURCE_NOT_FOUND: "Không tìm thấy dữ liệu yêu cầu.",
  VALIDATION_FAILED: "Một số thông tin chưa hợp lệ. Kiểm tra lại rồi thử lại.",
  MISSING_REQUIRED_HEADER: "Yêu cầu thiếu thông tin bắt buộc. Tải lại trang rồi thử lại.",
  INVALID_ORDER_TRANSITION: "Không thể chuyển đơn sang trạng thái này. Tải lại hàng đợi để xem trạng thái mới nhất.",
  ORDER_CANNOT_BE_CANCELLED: "Không thể hủy đơn ở trạng thái hiện tại.",
  PICKUP_COURIER_NOT_ALLOWED: "Đơn nhận tại cửa hàng không dùng đơn vị vận chuyển. Chỉ ghi chú bàn giao.",
  INVENTORY_INSUFFICIENT_STOCK: "Chi nhánh không đủ hàng có sẵn.",
  // TASK-044: staff sign-in bot protection and courier dispatch.
  BOT_VERIFICATION_REQUIRED: "Hoàn tất bước xác minh chống bot rồi đăng nhập lại.",
  BOT_VERIFICATION_FAILED: "Xác minh chống bot chưa thành công hoặc đã hết hạn. Xác minh lại rồi đăng nhập.",
  NOT_DELIVERY_ORDER: "Đơn này không phải đơn giao tận nơi nên không gọi được shipper.",
  ORDER_NOT_DISPATCHABLE: "Chưa gọi được shipper: đơn đã hủy, đã hoàn thành, hoặc là đơn thanh toán trực tuyến chưa được thanh toán.",
};

const unknownProblemMessage = "Hệ thống không thực hiện được yêu cầu.";

/**
 * The message for a failed API call. Known error codes get their Vietnamese text, unknown codes a
 * generic one, server errors (5xx) and responses without a code the caller's own fallback.
 */
export function problemMessage(error: unknown, fallback: string) {
  if (!(error instanceof ApiProblemError)) return fallback;
  const { status, errorCode } = error.problem;
  if (!errorCode) return fallback;
  const text = status >= 500
    ? fallback
    : Object.hasOwn(problemMessages, errorCode) ? problemMessages[errorCode] : unknownProblemMessage;
  return `${text} (Mã lỗi: ${errorCode})`;
}
