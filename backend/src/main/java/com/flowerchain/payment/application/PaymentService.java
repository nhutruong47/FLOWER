package com.flowerchain.payment.application;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.audit.api.AuditEntryCommand;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.payment.api.PaymentApi;
import com.flowerchain.payment.internal.PaymentEntity;
import com.flowerchain.payment.internal.PaymentRefundEntity;
import com.flowerchain.payment.internal.PaymentRefundRepository;
import com.flowerchain.payment.internal.PaymentRepository;
import com.flowerchain.payment.internal.PaymentWebhookEventEntity;
import com.flowerchain.payment.internal.PaymentWebhookEventRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionOperations;

@Service
public class PaymentService implements PaymentApi {

    /**
     * Providers accepted on the generic shared-secret HMAC route. Real gateways (VNPay, PayOS) are not accepted
     * here: their notifications must be verified with the provider's own documented method (REQ-009), which
     * {@link GatewayNotificationService} does before handing them to {@link #processVerifiedGatewayEvent}.
     */
    private static final Set<String> SUPPORTED_PROVIDERS = Set.of("sandbox-hmac");

    private final PaymentRepository paymentRepository;
    private final PaymentWebhookEventRepository webhookEventRepository;
    private final PaymentRefundRepository refundRepository;
    private final OrderApi orderApi;
    private final AuditApi auditApi;
    private final ObjectMapper objectMapper;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;
    private final TransactionOperations transactionOperations;
    private final String webhookSecret;
    private final boolean sandboxWebhookEnabled;

    public PaymentService(
            PaymentRepository paymentRepository,
            PaymentWebhookEventRepository webhookEventRepository,
            PaymentRefundRepository refundRepository,
            OrderApi orderApi,
            AuditApi auditApi,
            ObjectMapper objectMapper,
            ApplicationEventPublisher eventPublisher,
            Clock clock,
            TransactionOperations transactionOperations,
            @Value("${flowerchain.payment.webhook-secret}") String webhookSecret,
            @Value("${flowerchain.payment.sandbox-webhook-enabled:false}") boolean sandboxWebhookEnabled) {
        this.paymentRepository = paymentRepository;
        this.webhookEventRepository = webhookEventRepository;
        this.refundRepository = refundRepository;
        this.orderApi = orderApi;
        this.auditApi = auditApi;
        this.objectMapper = objectMapper;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
        this.transactionOperations = transactionOperations;
        this.webhookSecret = WebhookSecretPolicy.requireUsable(webhookSecret);
        this.sandboxWebhookEnabled = sandboxWebhookEnabled;
    }

    public record WebhookPayloadJson(
            String eventId,
            String transactionId,
            UUID orderId,
            String status,
            String amount,
            String currencyCode,
            Instant occurredAt) {}

    /**
     * Verifies and records one payment webhook delivery.
     *
     * <p>Not {@code @Transactional}: the database work runs in its own transaction so that a delivery
     * blocked by a unique constraint (REQ-010) is rolled back cleanly and then acknowledged, instead of
     * failing at commit with an unexpected rollback (BUG-006).
     */
    @Override
    public WebhookAckDto processWebhook(String providerRaw, String signatureHeader, String rawBody) {
        // Security re-review of TASK-044, finding 3: the shared-secret route is closed here too, not only in the
        // controller, so no other caller of this module API can use it while it is off.
        if (!sandboxWebhookEnabled) {
            throw FlowerChainException.notFound("No payment webhook route for provider " + providerRaw + ".");
        }
        String provider = providerRaw == null ? "" : providerRaw.trim().toLowerCase(Locale.ROOT);
        if (!SUPPORTED_PROVIDERS.contains(provider)) {
            throw FlowerChainException.badRequest(
                    "UNSUPPORTED_PAYMENT_PROVIDER", "Unsupported payment webhook provider: " + providerRaw);
        }

        // REQ-009: Cryptographically verify webhook signature over raw body BEFORE doing anything else
        verifyHmacSignatureOrThrow(signatureHeader, rawBody);

        WebhookPayloadJson payload;
        try {
            payload = objectMapper.readValue(rawBody, WebhookPayloadJson.class);
        } catch (Exception e) {
            throw FlowerChainException.badRequest("INVALID_WEBHOOK_PAYLOAD", "Malformed payment webhook JSON payload.");
        }

        if (payload == null
                || payload.eventId() == null || payload.eventId().isBlank()
                || payload.transactionId() == null || payload.transactionId().isBlank()
                || payload.orderId() == null
                || payload.status() == null || payload.status().isBlank()
                || payload.amount() == null || payload.amount().isBlank()
                || payload.currencyCode() == null || payload.currencyCode().isBlank()) {
            throw FlowerChainException.badRequest(
                    "INVALID_WEBHOOK_PAYLOAD",
                    "Payment webhook requires eventId, transactionId, orderId, status, amount, and currencyCode.");
        }

        return recordIdempotently(provider, payload.eventId().trim(), payload.transactionId().trim(), payload);
    }

    /**
     * A gateway notification whose authenticity the caller has already verified with the provider's documented
     * method (REQ-009), and whose order was resolved from a server-side checkout session, never from the payload.
     */
    record VerifiedGatewayEvent(
            String provider,
            String eventId,
            String transactionId,
            UUID orderId,
            String status,
            String amount,
            String currencyCode) {}

    /** Package-private: only the signature-verifying adapters in this package may call it. */
    WebhookAckDto processVerifiedGatewayEvent(VerifiedGatewayEvent event) {
        WebhookPayloadJson payload = new WebhookPayloadJson(
                event.eventId(),
                event.transactionId(),
                event.orderId(),
                event.status(),
                event.amount(),
                event.currencyCode(),
                null);
        return recordIdempotently(event.provider(), event.eventId(), event.transactionId(), payload);
    }

    private WebhookAckDto recordIdempotently(
            String provider, String eventId, String transactionId, WebhookPayloadJson payload) {
        try {
            return transactionOperations.execute(
                    status -> recordVerifiedWebhook(provider, eventId, transactionId, payload));
        } catch (DataIntegrityViolationException ex) {
            // REQ-010: a concurrent delivery of the same event or transaction committed first and the
            // unique constraint rejected this one, whose transaction has rolled back. Acknowledge it.
            if (webhookEventRepository.findByProviderAndProviderEventId(provider, eventId).isPresent()
                    || paymentRepository.findByProviderAndProviderTransactionId(provider, transactionId).isPresent()) {
                return new WebhookAckDto(eventId, "ALREADY_PROCESSED_IDEMPOTENT");
            }
            throw ex;
        }
    }

    private WebhookAckDto recordVerifiedWebhook(
            String provider, String eventId, String transactionId, WebhookPayloadJson payload) {
        // REQ-010: Idempotent event deduplication check (same provider + eventId)
        Optional<PaymentWebhookEventEntity> existingEvent =
                webhookEventRepository.findByProviderAndProviderEventId(provider, eventId);
        if (existingEvent.isPresent()) {
            return new WebhookAckDto(eventId, "ALREADY_PROCESSED_IDEMPOTENT");
        }

        String rawAmount = payload.amount().trim();
        // BUG-023: Reject exponent notation, more than 2 decimal places, or >17 integer digits before BigDecimal parsing.
        if (!rawAmount.matches("\\d{1,17}(\\.\\d{1,2})?")) {
            throw FlowerChainException.badRequest(
                    "INVALID_WEBHOOK_AMOUNT",
                    "Webhook amount must be a plain non-negative decimal with at most 2 decimal places.");
        }
        BigDecimal webhookAmount = new BigDecimal(rawAmount).setScale(2, RoundingMode.HALF_UP);

        String status = payload.status().trim().toUpperCase(Locale.ROOT);
        if (!"CAPTURED".equals(status) && !"FAILED".equals(status)) {
            throw FlowerChainException.badRequest(
                    "INVALID_WEBHOOK_STATUS", "Webhook status must be CAPTURED or FAILED.");
        }

        // BUG-007: Serialize concurrent payment webhooks for the same order with a row lock before checking PAID.
        OrderForPaymentDto order = orderApi.lockOrderForPaymentOrThrow(payload.orderId());
        // Security review of TASK-044, finding #1: a gateway event can only pay an order the customer placed for
        // online payment. A COD or bank-transfer order is never marked paid here, whatever a verified event says.
        if (!"ONLINE_GATEWAY".equals(order.paymentMethod())) {
            throw FlowerChainException.conflict(
                    "ORDER_NOT_ONLINE_PAYMENT",
                    "Order does not take online payment",
                    "Order " + order.orderNumber() + " was not placed for online payment.");
        }
        if (order.totalAmount().setScale(2, RoundingMode.HALF_UP).compareTo(webhookAmount) != 0) {
            throw FlowerChainException.badRequest(
                    "WEBHOOK_AMOUNT_MISMATCH",
                    "Webhook amount " + webhookAmount.toPlainString()
                            + " does not match order total " + order.totalAmount().toPlainString() + ".");
        }

        // BUG-013: the webhook must name the order's currency; the right number in another currency pays nothing.
        String currency = payload.currencyCode().trim().toUpperCase(Locale.ROOT);
        if (!currency.equalsIgnoreCase(order.currencyCode())) {
            throw FlowerChainException.badRequest(
                    "WEBHOOK_CURRENCY_MISMATCH",
                    "Webhook currency " + currency + " does not match the order currency.");
        }

        // BUG-008 & BUG-013: Check if this transaction already exists and verify it matches order, amount, and currency.
        Optional<PaymentEntity> existingTx =
                paymentRepository.findByProviderAndProviderTransactionId(provider, transactionId);
        if (existingTx.isPresent()) {
            PaymentEntity tx = existingTx.get();
            if (!tx.getOrderId().equals(order.orderId())
                    || tx.getAmount().setScale(2, RoundingMode.HALF_UP).compareTo(webhookAmount) != 0
                    || !tx.getCurrencyCode().equalsIgnoreCase(currency)) {
                throw FlowerChainException.badRequest(
                        "WEBHOOK_TRANSACTION_MISMATCH",
                        "Webhook transaction " + transactionId
                                + " does not match the recorded payment's order, amount, or currency.");
            }
        }

        Instant now = Instant.now(clock);
        // Security re-review of TASK-044, finding 1 (also BUG-036): only an order still waiting for its payment can be
        // paid. Paid, partly or fully refunded, cancelled or otherwise moved-on orders are settled, so a new capture
        // for them is kept as NEEDS_REFUND below and never marks them paid again.
        boolean orderAwaitingPayment =
                "PENDING_PAYMENT".equals(order.status()) && "UNPAID".equals(order.paymentStatus());
        boolean orderAlreadySettled = !orderAwaitingPayment;
        boolean txAllowsTransition = existingTx
                .map(tx -> "FAILED".equals(tx.getStatus()) && "CAPTURED".equals(status))
                .orElse(true);

        // Security review of TASK-044, finding #3 (B25): new money captured for a settled order (paid, refunded or
        // cancelled) is kept as a NEEDS_REFUND payment, never dropped, so staff can refund it.
        boolean capturesNewMoney = "CAPTURED".equals(status)
                && existingTx.map(tx -> "FAILED".equals(tx.getStatus())).orElse(true);
        String outcome;
        if (orderAlreadySettled && capturesNewMoney) {
            outcome = "NEEDS_REFUND";
        } else if (orderAlreadySettled || !txAllowsTransition) {
            outcome = "IGNORED_STALE";
        } else {
            outcome = "PROCESSED";
        }

        // Always record the verified webhook event (even when IGNORED_STALE so duplicate captures / stale events are auditable).
        webhookEventRepository.saveAndFlush(new PaymentWebhookEventEntity(
                UUID.randomUUID(),
                provider,
                eventId,
                transactionId,
                order.orderId(),
                true,
                outcome,
                now));

        if ("IGNORED_STALE".equals(outcome)) {
            return new WebhookAckDto(eventId, "IGNORED_STALE");
        }
        if ("NEEDS_REFUND".equals(outcome)) {
            recordCaptureNeedingRefund(provider, transactionId, order, existingTx, webhookAmount, currency, now);
            return new WebhookAckDto(eventId, "NEEDS_REFUND");
        }

        UUID paymentId;

        if (existingTx.isPresent()) {
            PaymentEntity tx = existingTx.get();
            tx.markCaptured(now);
            paymentRepository.saveAndFlush(tx);
            paymentId = tx.getId();
        } else {
            paymentId = UUID.randomUUID();
            Instant capturedAt = "CAPTURED".equals(status) ? now : null;
            // Flushed so that a concurrent duplicate transaction ID fails inside this transaction (BUG-006).
            paymentRepository.saveAndFlush(new PaymentEntity(
                    paymentId,
                    order.orderId(),
                    provider,
                    "ONLINE_GATEWAY",
                    transactionId,
                    status,
                    webhookAmount,
                    currency,
                    capturedAt,
                    now));
        }

        if ("CAPTURED".equals(status)) {
            orderApi.markOrderPaidByVerifiedWebhook(order.orderId(), paymentId, transactionId);
            eventPublisher.publishEvent(new PaymentVerifiedEvent(
                    paymentId,
                    order.orderId(),
                    provider,
                    transactionId,
                    webhookAmount.toPlainString(),
                    currency,
                    order.processingBranchId()));
        }

        return new WebhookAckDto(eventId, "PROCESSED");
    }

    private void recordCaptureNeedingRefund(
            String provider,
            String transactionId,
            OrderForPaymentDto order,
            Optional<PaymentEntity> existingTx,
            BigDecimal amount,
            String currency,
            Instant now) {
        PaymentEntity payment;
        if (existingTx.isPresent()) {
            payment = existingTx.get();
            payment.markNeedsRefund(now);
        } else {
            payment = new PaymentEntity(
                    UUID.randomUUID(),
                    order.orderId(),
                    provider,
                    "ONLINE_GATEWAY",
                    transactionId,
                    "NEEDS_REFUND",
                    amount,
                    currency,
                    now,
                    now);
        }
        paymentRepository.saveAndFlush(payment);

        auditApi.record(new AuditEntryCommand(
                "REFUND",
                "PAYMENT_NEEDS_REFUND",
                order.processingBranchId(),
                "PAYMENT",
                payment.getId(),
                null,
                "WEBHOOK",
                "{\"orderStatus\":\"" + order.status() + "\",\"paymentStatus\":\"" + order.paymentStatus() + "\"}",
                "{\"paymentStatus\":\"NEEDS_REFUND\",\"amount\":\"" + amount.toPlainString()
                        + "\",\"orderId\":\"" + order.orderId() + "\"}"));

        eventPublisher.publishEvent(new PaymentNeedsRefundEvent(
                payment.getId(),
                order.orderId(),
                order.processingBranchId(),
                order.orderNumber(),
                provider,
                amount.toPlainString(),
                currency));
    }

    @Override
    @Transactional
    public RefundDto createRefund(
            UUID paymentId,
            String refundAmountRaw,
            String reason,
            String externalRefundRef,
            UUID staffActorId,
            boolean callerHasGlobalAccess,
            Set<UUID> callerAuthorizedBranchIds) {
        // BUG-012: lock the order first, then read the payment with its own lock, then the refunds, so two refunds for
        // one order, or a refund and a staff status change, run one after another and decide on what is committed.
        // Lock order as in the webhook: the order, then the payment.
        UUID paymentOrderId = paymentRepository
                .findOrderIdById(paymentId)
                .orElseThrow(() -> FlowerChainException.notFound("Payment " + paymentId + " not found."));
        OrderForPaymentDto order = orderApi.lockOrderForPaymentOrThrow(paymentOrderId);
        PaymentEntity payment = paymentRepository
                .findByIdForUpdate(paymentId)
                .orElseThrow(() -> FlowerChainException.notFound("Payment " + paymentId + " not found."));
        if (!callerHasGlobalAccess
                && (callerAuthorizedBranchIds == null
                        || !callerAuthorizedBranchIds.contains(order.processingBranchId()))) {
            throw FlowerChainException.forbidden(
                    "BRANCH_ACCESS_DENIED",
                    "You are not authorized to issue a refund for order " + order.orderId()
                            + " belonging to branch " + order.processingBranchId() + ".");
        }

        if (!"CAPTURED".equals(payment.getStatus())
                && !"REFUNDED".equals(payment.getStatus())
                && !"NEEDS_REFUND".equals(payment.getStatus())) {
            throw FlowerChainException.conflict(
                    "PAYMENT_NOT_REFUNDABLE",
                    "Payment is not refundable",
                    "Only CAPTURED or NEEDS_REFUND payments can be refunded (current status: "
                            + payment.getStatus() + ").");
        }
        // A NEEDS_REFUND payment never paid the order, so refunding it leaves the order's payment status alone.
        boolean refundsUnappliedCapture = "NEEDS_REFUND".equals(payment.getStatus());

        String trimmedRefund = refundAmountRaw == null ? "" : refundAmountRaw.trim();
        if (!trimmedRefund.matches("\\d{1,17}(\\.\\d{1,2})?")) {
            throw FlowerChainException.badRequest(
                    "INVALID_REFUND_AMOUNT",
                    "Refund amount must be a plain decimal with at most 17 integer digits and 2 decimal places.");
        }
        BigDecimal refundAmount = new BigDecimal(trimmedRefund).setScale(2, RoundingMode.HALF_UP);
        if (refundAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw FlowerChainException.badRequest("INVALID_REFUND_AMOUNT", "Refund amount must be positive.");
        }

        List<PaymentRefundEntity> existingRefunds = refundRepository.findByPaymentId(paymentId);
        BigDecimal alreadyRefunded = existingRefunds.stream()
                .map(PaymentRefundEntity::getRefundAmount)
                .reduce(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), BigDecimal::add);
        BigDecimal newCumulativeRefund = alreadyRefunded.add(refundAmount);

        if (newCumulativeRefund.compareTo(payment.getAmount()) > 0) {
            throw FlowerChainException.conflict(
                    "DUPLICATE_RESOURCE",
                    "Refund exceeds captured payment amount",
                    "Cumulative refund amount " + newCumulativeRefund.toPlainString()
                            + " exceeds captured payment amount " + payment.getAmount().toPlainString() + ".");
        }

        Instant now = Instant.now(clock);
        UUID refundId = UUID.randomUUID();
        PaymentRefundEntity savedRefund = refundRepository.save(new PaymentRefundEntity(
                refundId,
                paymentId,
                order.orderId(),
                refundAmount,
                reason.trim(),
                externalRefundRef != null && !externalRefundRef.isBlank() ? externalRefundRef.trim() : null,
                staffActorId,
                now));

        boolean fullRefund = newCumulativeRefund.compareTo(payment.getAmount()) == 0;
        if (fullRefund) {
            payment.markRefunded(now);
            paymentRepository.save(payment);
        }

        if (!refundsUnappliedCapture) {
            orderApi.recordOrderRefunded(order.orderId(), refundAmount, fullRefund, staffActorId, reason.trim());
        }

        auditApi.record(new AuditEntryCommand(
                "REFUND",
                "PAYMENT_REFUND_CREATED",
                order.processingBranchId(),
                "PAYMENT_REFUND",
                refundId,
                staffActorId,
                "STAFF",
                "{\"alreadyRefunded\":\"" + alreadyRefunded.toPlainString() + "\"}",
                "{\"refundAmount\":\"" + refundAmount.toPlainString() + "\",\"paymentId\":\"" + paymentId + "\"}"));

        eventPublisher.publishEvent(new PaymentRefundedEvent(
                refundId, paymentId, order.orderId(), refundAmount.toPlainString(), staffActorId));

        return toRefundDto(savedRefund);
    }

    @Transactional(readOnly = true)
    public List<PaymentDto> listOrderPayments(
            UUID orderId, boolean callerHasGlobalAccess, Set<UUID> callerAuthorizedBranchIds) {
        OrderForPaymentDto order = orderApi.getOrderForPaymentOrThrow(orderId);
        if (!callerHasGlobalAccess
                && (callerAuthorizedBranchIds == null
                        || !callerAuthorizedBranchIds.contains(order.processingBranchId()))) {
            throw FlowerChainException.forbidden(
                    "BRANCH_ACCESS_DENIED",
                    "You are not authorized to view payments for order " + orderId + ".");
        }
        return paymentRepository.findByOrderIdOrderByCreatedAtDesc(orderId).stream()
                .map(p -> new PaymentDto(
                        p.getId(),
                        p.getOrderId(),
                        p.getProvider(),
                        p.getPaymentMethod(),
                        p.getProviderTransactionId(),
                        p.getStatus(),
                        p.getAmount().toPlainString(),
                        p.getCurrencyCode(),
                        p.getCapturedAt(),
                        p.getCreatedAt()))
                .toList();
    }

    public String computeHmacSignature(String rawBody) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal(rawBody.getBytes(StandardCharsets.UTF_8));
            return "sha256=" + HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to compute HMAC-SHA256 signature", e);
        }
    }

    private void verifyHmacSignatureOrThrow(String signatureHeader, String rawBody) {
        if (signatureHeader == null || signatureHeader.isBlank() || rawBody == null || rawBody.isBlank()) {
            throw FlowerChainException.unauthorized(
                    "WEBHOOK_SIGNATURE_INVALID", "Missing or invalid payment webhook signature.");
        }
        String normalizedHeader = signatureHeader.trim().toLowerCase(Locale.ROOT);
        if (!normalizedHeader.startsWith("sha256=")) {
            normalizedHeader = "sha256=" + normalizedHeader;
        }
        String expected = computeHmacSignature(rawBody);
        boolean matches = MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                normalizedHeader.getBytes(StandardCharsets.UTF_8));
        if (!matches) {
            throw FlowerChainException.unauthorized(
                    "WEBHOOK_SIGNATURE_INVALID", "Cryptographic payment webhook signature verification failed.");
        }
    }

    private RefundDto toRefundDto(PaymentRefundEntity entity) {
        return new RefundDto(
                entity.getId(),
                entity.getPaymentId(),
                entity.getOrderId(),
                entity.getRefundAmount().toPlainString(),
                entity.getReason(),
                entity.getExternalRefundRef(),
                entity.getApprovedByStaffId(),
                entity.getRefundedAt());
    }
}
