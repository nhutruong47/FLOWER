package com.flowerchain.order.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

public interface OrderApi {

    record OrderLineSnapshotDto(
            UUID productId,
            String skuSnapshot,
            String productNameSnapshot,
            String unitPriceSnapshot,
            int quantity,
            String lineTotalSnapshot) {}

    record OrderDetailDto(
            UUID id,
            String orderNumber,
            UUID customerId,
            UUID processingBranchId,
            String fulfilmentType,
            String status,
            String paymentMethod,
            String paymentStatus,
            String itemsSubtotal,
            String deliveryFee,
            String discountAmount,
            String totalAmount,
            String currencyCode,
            String recipientName,
            String recipientPhone,
            String deliveryStreetAddress,
            String deliveryDistrict,
            String deliveryCity,
            List<OrderLineSnapshotDto> lines,
            Instant createdAt,
            Instant updatedAt) {}

    /** {@code paymentMethod} is the method the customer declared at checkout; null for historical orders. */
    record OrderForPaymentDto(
            UUID orderId,
            String orderNumber,
            UUID customerId,
            UUID processingBranchId,
            String status,
            String paymentStatus,
            BigDecimal totalAmount,
            String currencyCode,
            String paymentMethod) {

        public OrderForPaymentDto(
                UUID orderId,
                String orderNumber,
                UUID customerId,
                UUID processingBranchId,
                String status,
                String paymentStatus,
                BigDecimal totalAmount,
                String currencyCode) {
            this(orderId, orderNumber, customerId, processingBranchId, status, paymentStatus, totalAmount,
                    currencyCode, null);
        }
    }

    record OrderPlacedEvent(
            UUID orderId,
            String orderNumber,
            UUID customerId,
            UUID processingBranchId,
            String fulfilmentType,
            String totalAmount) {}

    record OrderStatusChangedEvent(
            UUID orderId,
            String orderNumber,
            UUID customerId,
            UUID processingBranchId,
            String fromStatus,
            String toStatus) {}

    OrderForPaymentDto getOrderForPaymentOrThrow(UUID orderId);

    /** Acquires a pessimistic write lock on the order row before recording a verified payment (BUG-007). */
    OrderForPaymentDto lockOrderForPaymentOrThrow(UUID orderId);

    OrderDetailDto getAdminOrderOrThrow(
            UUID orderId, boolean callerHasGlobalAccess, Set<UUID> callerAuthorizedBranchIds);

    void markOrderPaidByVerifiedWebhook(UUID orderId, UUID paymentId, String providerTransactionId);

    void recordOrderRefunded(UUID orderId, BigDecimal refundedAmount, boolean fullRefund, UUID staffActorId, String reason);

    List<OrderDetailDto> findOrdersForRevenueReport(Set<UUID> branchIds, Instant from, Instant to);
}
