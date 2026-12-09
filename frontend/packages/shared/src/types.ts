export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  errorCode?: string;
  requestId?: string;
  timestamp: string;
  errors?: Record<string, string>;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface PublicBranchResponse {
  id: string;
  code: string;
  name: string;
  streetAddress: string;
  district: string;
  city: string;
  phone: string;
  latitude: number;
  longitude: number;
  operatingHours: string;
}

export interface AdminBranchResponse extends PublicBranchResponse {
  maxDeliveryRadiusKm: number;
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
}

export interface CategoryResponse {
  id: string;
  slug: string;
  name: string;
  description?: string;
  displayOrder: number;
  status: "ACTIVE" | "ARCHIVED";
}

export interface StorefrontProductResponse {
  productId: string;
  sku: string;
  name: string;
  description?: string;
  imageUrl?: string;
  unitLabel?: string;
  categoryId: string;
  branchId: string;
  unitPrice: string;
  currencyCode: string;
  availableStock: number;
  inStock: boolean;
}

export interface OrderItemInput {
  productId: string;
  quantity: number;
}

export interface OrderLineSnapshotResponse {
  productId: string;
  skuSnapshot: string;
  productNameSnapshot: string;
  unitPriceSnapshot: string;
  quantity: number;
  lineTotalSnapshot: string;
}

export interface OrderQuoteRequest {
  browsingBranchId?: string;
  fulfilmentType: "DELIVERY" | "PICKUP";
  pickupBranchId?: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  items: OrderItemInput[];
}

export interface OrderQuoteResponse {
  processingBranchId: string;
  processingBranchName: string;
  priceChangedFromBrowsingBranch: boolean;
  itemsSubtotal: string;
  deliveryFee: string;
  totalAmount: string;
  currencyCode: string;
  lines: OrderLineSnapshotResponse[];
}

export interface PlaceOrderRequest {
  fulfilmentType: "DELIVERY" | "PICKUP";
  pickupBranchId?: string;
  paymentMethod: "ONLINE_GATEWAY" | "COD" | "PAY_AT_PICKUP";
  recipientName: string;
  recipientPhone: string;
  deliveryStreetAddress?: string;
  deliveryDistrict?: string;
  deliveryCity?: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  requestedSlotStart?: string;
  requestedSlotEnd?: string;
  confirmedTotalAmount: string;
  confirmedProcessingBranchId?: string;
  items: OrderItemInput[];
}

export type OrderStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "PREPARING"
  | "READY_FOR_DELIVERY"
  | "OUT_FOR_DELIVERY"
  | "READY_FOR_PICKUP"
  | "COMPLETED"
  | "CANCELLED";

export type PaymentStatus = "UNPAID" | "PAID" | "PARTIALLY_REFUNDED" | "REFUNDED";

export type FulfilmentType = OrderDetailResponse["fulfilmentType"];

export type PaymentMethod = PlaceOrderRequest["paymentMethod"];

export interface OrderDetailResponse {
  id: string;
  orderNumber: string;
  customerId: string;
  processingBranchId: string;
  fulfilmentType: "DELIVERY" | "PICKUP";
  status: OrderStatus;
  paymentMethod?: PlaceOrderRequest["paymentMethod"] | null;
  paymentStatus: PaymentStatus;
  itemsSubtotal: string;
  deliveryFee: string;
  discountAmount: string;
  totalAmount: string;
  currencyCode: string;
  recipientName: string;
  recipientPhone: string;
  deliveryStreetAddress?: string;
  deliveryDistrict?: string;
  deliveryCity?: string;
  lines: OrderLineSnapshotResponse[];
  createdAt: string;
  updatedAt: string;
}

/* Online payment, courier dispatch and bot protection (TASK-044). */

export type PaymentProviderId = "vnpay" | "payos" | "sandbox";

export interface PaymentProviderResponse {
  id: PaymentProviderId;
  displayName: string;
  /** A test gateway that moves no real money. */
  sandbox: boolean;
}

/** GET /storefront/payments/providers. An empty list means online payment is not offered. */
export interface PaymentProvidersResponse {
  providers: PaymentProviderResponse[];
}

/** POST /storefront/payments/checkout-session */
export interface CheckoutSessionRequest {
  orderId: string;
  provider: PaymentProviderId;
}

export interface CheckoutSessionResponse {
  orderId: string;
  orderNumber: string;
  provider: PaymentProviderId;
  reference: string;
  /** The gateway page; the browser navigates the whole page there. */
  checkoutUrl: string;
  amount: string;
  currencyCode: string;
  expiresAt: string;
}

/**
 * GET /storefront/payments/status?reference=… Only `paymentStatus === "PAID"` proves payment (REQ-009);
 * the browser coming back from the gateway proves nothing.
 */
export interface PaymentStatusResponse {
  reference: string;
  provider: PaymentProviderId;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  amount: string;
  currencyCode: string;
  /** The checkout session's own state (OPEN, PAID or FAILED in the current schema). */
  sessionStatus: string;
}

/** GET /public/turnstile */
export interface TurnstileConfigResponse {
  enabled: boolean;
  siteKey: string | null;
}

export type CourierDispatchStatus = "DISPATCHED" | "ALREADY_DISPATCHED" | "MANUAL_BOOKING_REQUIRED";

/** POST /admin/orders/{orderId}/delivery/dispatch-courier */
export interface CourierDispatchResponse {
  orderId: string;
  courierProvider: string | null;
  trackingReference: string | null;
  status: CourierDispatchStatus;
  liveApiDispatched: boolean;
}

export type StaffRole =
  | "SYSTEM_OWNER"
  | "HEAD_OFFICE_ADMIN"
  | "BRANCH_MANAGER"
  | "SALES_STAFF"
  | "INVENTORY_STAFF"
  | "DELIVERY_STAFF";

export interface StaffUserResponse {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  status: "ACTIVE" | "DISABLED";
  roles: StaffRole[];
  globalAccess: boolean;
  authorizedBranchIds: string[];
}

export interface StaffAuthResponse {
  accessToken: string;
  expiresInSeconds: number;
  staff: StaffUserResponse;
}

export interface CustomerProfileResponse {
  id: string;
  email: string;
  fullName: string;
  phone: string;
}

export interface CustomerAuthResponse {
  accessToken: string;
  expiresInSeconds: number;
  customer: CustomerProfileResponse;
}

export interface BranchInventoryItemResponse {
  branchId: string;
  productId: string;
  sku: string;
  productName: string;
  availableStock: number;
  reservedStock: number;
  updatedAt: string;
}

export interface InventoryMovementResponse {
  id: string;
  branchId: string;
  productId: string;
  reasonCode: string;
  quantityDelta: number;
  availableAfter: number;
  reservedAfter: number;
  sourceDocumentType: string;
  sourceDocumentId: string;
  actorId?: string;
  actorType: string;
  note?: string;
  createdAt: string;
}

export interface StockTransferLineResponse {
  productId: string;
  requestedQuantity: number;
  dispatchedQuantity?: number;
  receivedQuantity?: number;
  discrepancyNote?: string;
}

export interface StockTransferResponse {
  id: string;
  transferNumber: string;
  sourceBranchId: string;
  targetBranchId: string;
  status: "REQUESTED" | "APPROVED" | "IN_TRANSIT" | "COMPLETED" | "CANCELLED" | "REJECTED";
  lines: StockTransferLineResponse[];
  createdAt: string;
}

export interface RevenueReportResponse {
  from: string;
  to: string;
  currencyCode: string;
  totalChainRevenue: string;
  totalChainOrders: number;
  branches: Array<{
    branchId: string;
    branchName: string;
    completedOrdersCount: number;
    deliveryOrdersCount: number;
    pickupOrdersCount: number;
    grossRevenue: string;
  }>;
}

export interface AuditLogResponse {
  id: string;
  category: string;
  action: string;
  branchId?: string;
  targetEntityType: string;
  targetEntityId?: string;
  actorId?: string;
  actorType: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  createdAt: string;
}
