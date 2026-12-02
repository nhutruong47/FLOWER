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

    record PaymentVerifiedEvent(
            UUID paymentId,
            UUID orderId,
            String provider,
            String providerTransactionId,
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
