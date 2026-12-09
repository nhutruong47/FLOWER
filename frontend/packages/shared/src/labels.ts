// Vietnamese texts shared by the storefront and the admin app (TASK-032).
// The terms come from docs/ui-ux/vietnamese-glossary.md; change both together.
import type { FulfilmentType, OrderStatus, PaymentMethod, PaymentStatus, ProblemDetail } from "./types";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  PREPARING: "Đang chuẩn bị",
  READY_FOR_DELIVERY: "Sẵn sàng giao",
  OUT_FOR_DELIVERY: "Đang giao",
  READY_FOR_PICKUP: "Sẵn sàng nhận tại cửa hàng",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "Chưa thanh toán",
  PAID: "Đã thanh toán",
  PARTIALLY_REFUNDED: "Đã hoàn một phần",
  REFUNDED: "Đã hoàn tiền",
};

export const FULFILMENT_LABELS: Record<FulfilmentType, string> = {
  DELIVERY: "Giao tận nơi",
  PICKUP: "Nhận tại cửa hàng",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  ONLINE_GATEWAY: "Thanh toán trực tuyến",
  COD: "Thanh toán khi nhận hàng (COD)",
  PAY_AT_PICKUP: "Thanh toán tại cửa hàng khi nhận hàng",
};

// Live API data is typed, but an unknown value shows its code instead of an empty label.
export function orderStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_LABELS[status] ?? status;
}

export function paymentStatusLabel(status: PaymentStatus): string {
  return PAYMENT_STATUS_LABELS[status] ?? status;
}

export function fulfilmentLabel(type: FulfilmentType): string {
  return FULFILMENT_LABELS[type] ?? type;
}

export function paymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHOD_LABELS[method] ?? method;
}

/* Problem Details (RFC 9457) in Vietnamese. The backend writes `title` and `detail` in English, so the UI
   shows a Vietnamese text chosen by `errorCode`, or by HTTP status for codes it does not know. */

export interface ProblemText {
  title: string;
  message: string;
}

const PROBLEM_TEXTS: Record<string, ProblemText> = {
  VALIDATION_FAILED: {
    title: "Thông tin chưa hợp lệ",
    message: "Một số thông tin chưa đúng. Vui lòng kiểm tra lại các mục bên dưới.",
  },
  AUTH_UNAUTHORIZED: {
    title: "Cần đăng nhập lại",
    message: "Phiên đăng nhập đã hết hạn, hoặc email và mật khẩu chưa đúng. Vui lòng đăng nhập lại.",
  },
  AUTH_FORBIDDEN_ROLE: {
    title: "Không có quyền thực hiện",
    message: "Tài khoản này không có quyền thực hiện thao tác này.",
  },
  BRANCH_ACCESS_DENIED: {
    title: "Không có quyền với chi nhánh này",
    message: "Tài khoản này không được phân quyền xem hoặc thay đổi dữ liệu của chi nhánh này.",
  },
  RESOURCE_NOT_FOUND: {
    title: "Không tìm thấy dữ liệu",
    message: "Dữ liệu này không tồn tại hoặc không còn nữa.",
  },
  DUPLICATE_RESOURCE: {
    title: "Dữ liệu bị trùng",
    message: "Thông tin này trùng với dữ liệu đã có, ví dụ mã, SKU hoặc email đã được dùng. Vui lòng kiểm tra lại.",
  },
  INVENTORY_INSUFFICIENT_STOCK: {
    title: "Không đủ hàng có sẵn",
    message: "Số lượng yêu cầu lớn hơn số hàng có sẵn ở chi nhánh. Tồn kho không được âm, nên thao tác chưa được thực hiện.",
  },
  INVENTORY_RESERVATION_MISSING: {
    title: "Hàng đang giữ không khớp",
    message: "Số hàng đang giữ cho đơn này không khớp. Vui lòng tải lại đơn rồi thử lại.",
  },
  IDEMPOTENCY_KEY_REQUIRED: {
    title: "Thiếu mã chống gửi trùng",
    message: "Yêu cầu thiếu mã chống gửi trùng. Vui lòng tải lại trang rồi thử lại.",
  },
  IDEMPOTENCY_KEY_PAYLOAD_MISMATCH: {
    title: "Yêu cầu khác lần gửi trước",
    message: "Lần gửi này khác lần gửi trước. Hãy kiểm tra xem đơn đã được ghi nhận chưa rồi mới gửi lại.",
  },
  ORDER_PRICE_MISMATCH: {
    title: "Tổng tiền đã thay đổi",
    message: "Giá ở chi nhánh xử lý đã thay đổi. Vui lòng lấy báo giá mới và xác nhận lại trước khi đặt hàng.",
  },
  ORDER_BRANCH_MISMATCH: {
    title: "Chi nhánh xử lý đã thay đổi",
    message: "Hệ thống đã chọn chi nhánh khác để xử lý đơn. Vui lòng xem báo giá mới trước khi đặt hàng.",
  },
  ORDER_BRANCH_CONFIRMATION_REQUIRED: {
    title: "Cần xác nhận chi nhánh xử lý",
    message: "Vui lòng lấy báo giá và xác nhận chi nhánh xử lý trước khi đặt hàng.",
  },
  ORDER_CANNOT_BE_CANCELLED: {
    title: "Không thể hủy đơn",
    message: "Đơn đã bắt đầu được chuẩn bị nên không thể hủy nữa.",
  },
  ORDER_REASSIGNMENT_NOT_ALLOWED: {
    title: "Không thể đổi chi nhánh xử lý",
    message: "Đơn đã bắt đầu được chuẩn bị nên không thể chuyển sang chi nhánh khác.",
  },
  SAME_PROCESSING_BRANCH: {
    title: "Chi nhánh mới trùng chi nhánh hiện tại",
    message: "Vui lòng chọn một chi nhánh khác với chi nhánh đang xử lý đơn.",
  },
  INVALID_ORDER_TRANSITION: {
    title: "Không thể đổi trạng thái đơn",
    message: "Đơn không thể chuyển sang trạng thái này từ trạng thái hiện tại. Vui lòng tải lại đơn.",
  },
  INVALID_TRANSFER_STATE: {
    title: "Không thể cập nhật phiếu chuyển kho",
    message: "Phiếu chuyển kho đang ở trạng thái không cho phép thao tác này. Vui lòng tải lại.",
  },
  DELIVERY_OUT_OF_COVERAGE: {
    title: "Ngoài phạm vi giao hàng",
    message: "Chưa có chi nhánh nào giao được tới địa chỉ này. Vui lòng kiểm tra lại vị trí giao hàng.",
  },
  DELIVERY_ADDRESS_REQUIRED: {
    title: "Thiếu địa chỉ giao hàng",
    message: "Vui lòng nhập địa chỉ, quận/huyện và tỉnh/thành phố.",
  },
  DELIVERY_COORDINATES_REQUIRED: {
    title: "Thiếu vị trí giao hàng",
    message: "Cần vĩ độ và kinh độ của nơi giao để chọn chi nhánh gần nhất.",
  },
  PICKUP_BRANCH_REQUIRED: {
    title: "Chưa chọn chi nhánh nhận hàng",
    message: "Vui lòng chọn chi nhánh để nhận hàng tại cửa hàng.",
  },
  COD_DELIVERY_REQUIRED: {
    title: "Cần chọn giao tận nơi và COD",
    message: "Đơn này cần hình thức giao tận nơi và thanh toán khi nhận hàng (COD).",
  },
  EMPTY_ORDER_ITEMS: {
    title: "Đơn chưa có sản phẩm",
    message: "Vui lòng thêm ít nhất một sản phẩm.",
  },
  INVALID_ORDER_ITEM: {
    title: "Sản phẩm trong đơn chưa hợp lệ",
    message: "Mỗi sản phẩm cần có số lượng lớn hơn 0.",
  },
  INVALID_QUANTITY: {
    title: "Số lượng chưa hợp lệ",
    message: "Số lượng phải lớn hơn 0.",
  },
  QUANTITY_TOO_LARGE: {
    title: "Số lượng quá lớn",
    message: "Số lượng này vượt quá mức hệ thống hỗ trợ.",
  },
  PRODUCT_NOT_ACTIVE: {
    title: "Sản phẩm ngừng bán",
    message: "Sản phẩm này hiện không còn được bán.",
  },
  BRANCH_INACTIVE: {
    title: "Chi nhánh tạm ngừng hoạt động",
    message: "Chi nhánh này hiện không hoạt động. Vui lòng chọn chi nhánh khác.",
  },
  BRANCH_PRICE_NOT_CONFIGURED: {
    title: "Chi nhánh chưa bán sản phẩm này",
    message: "Sản phẩm chưa có giá bán tại chi nhánh này.",
  },
  BRANCH_ID_REQUIRED: {
    title: "Chưa chọn chi nhánh",
    message: "Vui lòng chọn chi nhánh.",
  },
  PAYMENT_NOT_REFUNDABLE: {
    title: "Không thể hoàn tiền",
    message: "Chỉ hoàn được khoản thanh toán đã thu thành công.",
  },
  INVALID_REFUND_AMOUNT: {
    title: "Số tiền hoàn chưa hợp lệ",
    message: "Số tiền hoàn phải lớn hơn 0 và không vượt quá số đã thanh toán.",
  },
  INVALID_PRICE: {
    title: "Giá chưa hợp lệ",
    message: "Giá bán không được âm.",
  },
  INVALID_CONFIRMED_TOTAL: {
    title: "Tổng tiền xác nhận chưa hợp lệ",
    message: "Vui lòng lấy báo giá mới và xác nhận lại tổng tiền.",
  },
  INVALID_FULFILMENT_TYPE: {
    title: "Hình thức nhận hàng chưa hợp lệ",
    message: "Vui lòng chọn giao tận nơi hoặc nhận tại cửa hàng.",
  },
  INVALID_PAYMENT_METHOD: {
    title: "Phương thức thanh toán chưa hợp lệ",
    message: "Vui lòng chọn một phương thức thanh toán được hỗ trợ.",
  },
  INVALID_ADJUSTMENT_DELTA: {
    title: "Số lượng điều chỉnh chưa hợp lệ",
    message: "Hoa hỏng và hàng dập phải được ghi là số lượng giảm.",
  },
  INVALID_QUANTITY_DELTA: {
    title: "Số lượng điều chỉnh chưa hợp lệ",
    message: "Số lượng thay đổi phải khác 0.",
  },
  EMPTY_RECEIPT_LINES: {
    title: "Phiếu nhập hàng chưa có sản phẩm",
    message: "Vui lòng thêm ít nhất một sản phẩm vào phiếu nhập hàng.",
  },
  EMPTY_TRANSFER_LINES: {
    title: "Phiếu chuyển kho chưa có sản phẩm",
    message: "Vui lòng thêm ít nhất một sản phẩm cần chuyển.",
  },
  INVALID_TRANSFER_BRANCHES: {
    title: "Chi nhánh chuyển và nhận trùng nhau",
    message: "Chi nhánh chuyển đi và chi nhánh nhận phải khác nhau.",
  },
  INVALID_DISPATCH_QUANTITY: {
    title: "Số lượng xuất chưa hợp lệ",
    message: "Số lượng xuất đi phải lớn hơn 0.",
  },
  INVALID_RECEIVE_QUANTITY: {
    title: "Số lượng nhận chưa hợp lệ",
    message: "Số lượng nhận không được âm.",
  },
  RECEIVE_EXCEEDS_DISPATCH: {
    title: "Số lượng nhận vượt số đã xuất",
    message: "Số lượng nhận không được lớn hơn số lượng đã xuất đi.",
  },
  PICKUP_COURIER_NOT_ALLOWED: {
    title: "Đơn nhận tại cửa hàng không dùng đơn vị vận chuyển",
    message: "Với đơn nhận tại cửa hàng, hãy ghi chú bàn giao. Đơn vị vận chuyển và mã vận đơn chỉ dùng cho đơn giao tận nơi.",
  },
  INVALID_REPORT_DATE_RANGE: {
    title: "Khoảng thời gian chưa hợp lệ",
    message: "Vui lòng chọn ngày bắt đầu và ngày kết thúc. Ngày bắt đầu không được sau ngày kết thúc.",
  },
  ROLES_REQUIRED: {
    title: "Chưa chọn vai trò",
    message: "Vui lòng gán ít nhất một vai trò.",
  },
  BRANCH_ASSIGNMENT_REQUIRED: {
    title: "Chưa gán chi nhánh",
    message: "Vai trò theo chi nhánh cần được gán ít nhất một chi nhánh.",
  },
  INVALID_ROLE: {
    title: "Vai trò không hợp lệ",
    message: "Vai trò này không có trong hệ thống.",
  },
  // TASK-044: bot protection, online payment and courier dispatch.
  BOT_VERIFICATION_REQUIRED: {
    title: "Cần xác minh chống bot",
    message: "Vui lòng hoàn tất bước xác minh chống bot rồi thử lại.",
  },
  BOT_VERIFICATION_FAILED: {
    title: "Xác minh chống bot chưa thành công",
    message: "Bước xác minh chống bot chưa thành công hoặc đã hết hạn. Vui lòng xác minh lại rồi thử lại.",
  },
  ONLINE_PAYMENT_UNAVAILABLE: {
    title: "Thanh toán trực tuyến đang tạm ngưng",
    message: "Hiện chưa thể thanh toán trực tuyến. Vui lòng chọn thanh toán khi nhận hàng (COD) hoặc thử lại sau.",
  },
  ORDER_NOT_PAYABLE: {
    title: "Đơn không còn chờ thanh toán",
    message: "Đơn này đã được thanh toán, đã hủy hoặc không phải đơn thanh toán trực tuyến. Vui lòng tải lại đơn hàng.",
  },
  PAYMENT_PROVIDER_UNAVAILABLE: {
    title: "Cổng thanh toán chưa sẵn sàng",
    message: "Cổng thanh toán này hiện không dùng được. Vui lòng chọn cổng khác hoặc thử lại sau.",
  },
  PAYMENT_GATEWAY_ERROR: {
    title: "Cổng thanh toán chưa phản hồi",
    message: "Cổng thanh toán chưa phản hồi. Đơn vẫn ở trạng thái Chờ thanh toán; vui lòng thử lại sau ít phút.",
  },
  CHECKOUT_SESSION_LIMIT: {
    title: "Đã thử thanh toán quá nhiều lần",
    message: "Đơn này đã mở cổng thanh toán 5 lần. Vui lòng liên hệ cửa hàng để hoàn tất thanh toán.",
  },
  ONLINE_CHECKOUT_REQUIRED: {
    title: "Vui lòng đặt lại đơn",
    message: "Đơn thanh toán trực tuyến cần đặt qua bước thanh toán trực tuyến. Vui lòng tải lại trang rồi đặt lại.",
  },
  ONLINE_DELIVERY_REQUIRED: {
    title: "Thanh toán trực tuyến chỉ dành cho đơn giao tận nơi",
    message: "Vui lòng chọn giao tận nơi để thanh toán trực tuyến.",
  },
  ORDER_AWAITING_ONLINE_PAYMENT: {
    title: "Đơn đang chờ khách thanh toán",
    message: "Đơn thanh toán trực tuyến chỉ chuyển bước khi cổng thanh toán xác nhận đã nhận tiền. Bạn chỉ có thể hủy đơn.",
  },
  NOT_DELIVERY_ORDER: {
    title: "Không phải đơn giao tận nơi",
    message: "Chỉ gọi được đơn vị vận chuyển cho đơn giao tận nơi.",
  },
  ORDER_NOT_DISPATCHABLE: {
    title: "Chưa thể gọi đơn vị vận chuyển",
    message: "Đơn đã hủy, đã hoàn thành, hoặc là đơn thanh toán trực tuyến chưa được thanh toán.",
  },
  INTERNAL_ERROR: {
    title: "Hệ thống đang gặp sự cố",
    message: "Máy chủ gặp lỗi. Vui lòng thử lại sau ít phút. Nếu lỗi vẫn còn, hãy gửi mã tham chiếu bên dưới cho bộ phận hỗ trợ.",
  },
};

// docs/api/errors-auth-and-examples.md names three codes differently from the backend; both names are covered.
PROBLEM_TEXTS.ORDER_PRICE_CHANGED = PROBLEM_TEXTS.ORDER_PRICE_MISMATCH;
PROBLEM_TEXTS.INVALID_STATE_TRANSITION = PROBLEM_TEXTS.INVALID_ORDER_TRANSITION;
PROBLEM_TEXTS.DELIVERY_OUT_OF_RANGE = PROBLEM_TEXTS.DELIVERY_OUT_OF_COVERAGE;

function problemTextForStatus(status: number): ProblemText {
  if (status === 400) {
    return { title: "Thông tin chưa hợp lệ", message: "Vui lòng kiểm tra lại thông tin rồi thử lại." };
  }
  if (status === 401) return PROBLEM_TEXTS.AUTH_UNAUTHORIZED;
  if (status === 403) return PROBLEM_TEXTS.AUTH_FORBIDDEN_ROLE;
  if (status === 404) return PROBLEM_TEXTS.RESOURCE_NOT_FOUND;
  if (status === 409) {
    return { title: "Không thể thực hiện", message: "Dữ liệu vừa thay đổi. Vui lòng tải lại rồi thử lại." };
  }
  if (status === 422) {
    return { title: "Không thể xử lý yêu cầu", message: "Hệ thống chưa thể xử lý yêu cầu này. Vui lòng kiểm tra lại thông tin." };
  }
  if (status >= 500) return PROBLEM_TEXTS.INTERNAL_ERROR;
  return {
    title: "Đã có lỗi xảy ra",
    message: "Vui lòng thử lại. Nếu lỗi vẫn còn, hãy gửi mã lỗi bên dưới cho bộ phận hỗ trợ.",
  };
}

/** True for the 400 a protected sign-in or registration returns when the Turnstile token is missing or rejected. */
export function isBotVerificationProblem(problem: Pick<ProblemDetail, "errorCode"> | null | undefined): boolean {
  return problem?.errorCode === "BOT_VERIFICATION_REQUIRED" || problem?.errorCode === "BOT_VERIFICATION_FAILED";
}

/** The Vietnamese title and message for a Problem: by `errorCode` when known, otherwise by HTTP status. */
export function problemText(problem: Pick<ProblemDetail, "status" | "errorCode">): ProblemText {
  const known = problem.errorCode ? PROBLEM_TEXTS[problem.errorCode] : undefined;
  return known ?? problemTextForStatus(problem.status);
}

/* VALIDATION_FAILED field errors: the field names are API names and the messages are English Bean Validation
   defaults, so both are shown in Vietnamese. */

const FIELD_LABELS: Record<string, string> = {
  recipientName: "Tên người nhận",
  recipientPhone: "Số điện thoại người nhận",
  deliveryStreetAddress: "Địa chỉ giao hàng",
  deliveryDistrict: "Quận/huyện",
  deliveryCity: "Tỉnh/thành phố",
  deliveryLatitude: "Vĩ độ",
  deliveryLongitude: "Kinh độ",
  fulfilmentType: "Hình thức nhận hàng",
  paymentMethod: "Phương thức thanh toán",
  pickupBranchId: "Chi nhánh nhận hàng",
  confirmedTotalAmount: "Tổng tiền đã xác nhận",
  items: "Sản phẩm",
  lines: "Danh sách sản phẩm",
  productId: "Sản phẩm",
  quantity: "Số lượng",
  requestedQuantity: "Số lượng yêu cầu",
  dispatchedQuantity: "Số lượng xuất",
  receivedQuantity: "Số lượng nhận",
  email: "Email",
  password: "Mật khẩu",
  fullName: "Họ và tên",
  phone: "Số điện thoại",
  name: "Tên",
  code: "Mã",
  sku: "SKU",
  slug: "Đường dẫn",
  description: "Mô tả",
  imageUrl: "Ảnh",
  unitLabel: "Đơn vị tính",
  categoryId: "Danh mục",
  unitPrice: "Đơn giá",
  isSellable: "Đang bán",
  status: "Trạng thái",
  streetAddress: "Địa chỉ",
  district: "Quận/huyện",
  city: "Tỉnh/thành phố",
  latitude: "Vĩ độ",
  longitude: "Kinh độ",
  operatingHours: "Giờ mở cửa",
  maxDeliveryRadiusKm: "Bán kính giao hàng (km)",
  roles: "Vai trò",
  authorizedBranchIds: "Chi nhánh được phân quyền",
  sourceBranchId: "Chi nhánh chuyển đi",
  targetBranchId: "Chi nhánh nhận",
  newProcessingBranchId: "Chi nhánh xử lý mới",
  supplierName: "Nhà cung cấp",
  supplierReference: "Số chứng từ nhà cung cấp",
  adjustmentType: "Loại điều chỉnh",
  reason: "Lý do",
  reasonNote: "Ghi chú lý do",
  note: "Ghi chú",
  discrepancyNote: "Ghi chú chênh lệch",
  courierName: "Đơn vị vận chuyển",
  trackingReference: "Mã vận đơn",
  handoverNote: "Ghi chú bàn giao",
  refundAmount: "Số tiền hoàn",
  externalRefundRef: "Mã hoàn tiền của cổng thanh toán",
};

/** The Vietnamese label of an API field. "items[0].quantity" reads as "Số lượng"; an unknown field keeps its name. */
export function fieldLabel(field: string): string {
  const last = field.split(".").pop()?.replace(/\[\d+\]$/, "") ?? field;
  return FIELD_LABELS[field] ?? FIELD_LABELS[last] ?? field;
}

const VALIDATION_MESSAGES: Array<[RegExp, (match: RegExpMatchArray) => string]> = [
  [/^must not be (blank|empty)$/, () => "Không được để trống."],
  [/^must not be null$/, () => "Thông tin này là bắt buộc."],
  [/^size must be between 0 and (\d+)$/, (m) => `Tối đa ${m[1]} ký tự.`],
  [/^size must be between (\d+) and (\d+)$/, (m) => `Cần từ ${m[1]} đến ${m[2]} ký tự.`],
  [/^must be greater than or equal to (.+)$/, (m) => `Phải lớn hơn hoặc bằng ${m[1]}.`],
  [/^must be less than or equal to (.+)$/, (m) => `Phải nhỏ hơn hoặc bằng ${m[1]}.`],
  [/^must be greater than (.+)$/, (m) => `Phải lớn hơn ${m[1]}.`],
  [/^must be less than (.+)$/, (m) => `Phải nhỏ hơn ${m[1]}.`],
  [/^must be a well-formed email address$/, () => "Email chưa đúng định dạng."],
  [/^must match ".*"$/, () => "Giá trị chưa đúng định dạng."],
];

/**
 * A field error message in Vietnamese. English Bean Validation defaults are translated; a message that is
 * already Vietnamese (written by an app, with diacritics) is kept; any other English text becomes a generic message.
 */
export function validationMessage(message: string): string {
  const text = message.trim();
  for (const [pattern, translate] of VALIDATION_MESSAGES) {
    const match = text.match(pattern);
    if (match) return translate(match);
  }
  return /[^\u0000-\u007F]/.test(text) ? text : "Giá trị chưa hợp lệ.";
}
