package com.flowerchain.payment.api;

import java.time.Instant;
import java.util.UUID;

public interface PaymentApi {

    record PaymentDto(
            UUID id,
            UUID orderId,
            String provider,
            String paymentMethod,
            String providerTransactionId,
            String status,
            String amount,
            String currencyCode,
            Instant capturedAt,
            Instant createdAt) {}

    record WebhookAckDto(String eventId, String outcome) {}

    record RefundDto(
            UUID id,
            UUID paymentId,
            UUID orderId,
            String refundAmount,
            String reason,
            String externalRefundRef,
            UUID approvedByStaffId,
            Instant refundedAt) {}

    /** {@code processingBranchId} scopes the staff notification to that branch (BUG-044, REQ-011). */
    record PaymentVerifiedEvent(
            UUID paymentId,
            UUID orderId,
            String provider,
            String providerTransactionId,
            String amount,
            String currencyCode,
            UUID processingBranchId) {}

    /**
     * A verified capture arrived for an order that was already paid or cancelled. The money is recorded as a
     * NEEDS_REFUND payment and staff of the processing branch are told to refund it (B25, security review of
     * TASK-044 finding #3).
     */
    record PaymentNeedsRefundEvent(
            UUID paymentId,
            UUID orderId,
            UUID processingBranchId,
            String orderNumber,
            String provider,
            String amount,
            String currencyCode) {}

    record PaymentRefundedEvent(
            UUID refundId,
            UUID paymentId,
            UUID orderId,
            String refundAmount,
            UUID approvedByStaffId) {}

    WebhookAckDto processWebhook(String provider, String signatureHeader, String rawBody);

    RefundDto createRefund(
            UUID paymentId,
            String refundAmountRaw,
            String reason,
            String externalRefundRef,
            UUID staffActorId,
            boolean callerHasGlobalAccess,
            java.util.Set<UUID> callerAuthorizedBranchIds);
}
