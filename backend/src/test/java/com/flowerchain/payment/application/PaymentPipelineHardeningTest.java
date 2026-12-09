package com.flowerchain.payment.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.audit.api.AuditEntryCommand;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.payment.api.PaymentApi.PaymentNeedsRefundEvent;
import com.flowerchain.payment.application.PaymentService.VerifiedGatewayEvent;
import com.flowerchain.payment.internal.PaymentEntity;
import com.flowerchain.payment.internal.PaymentRefundRepository;
import com.flowerchain.payment.internal.PaymentRepository;
import com.flowerchain.payment.internal.PaymentWebhookEventRepository;
import com.flowerchain.payment.web.PaymentController;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.IdempotencyExecutor;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Security review of TASK-044 follow-ups.
 *
 * <ul>
 *   <li>TEST-062: the shared-secret test webhook route is closed unless explicitly enabled, and no verified event
 *       can pay an order that was not placed for online payment (finding #1).</li>
 *   <li>TEST-063: a capture for an order already paid or cancelled is kept as a NEEDS_REFUND payment, audited and
 *       reported to the branch, and refunding it leaves the order's own payment status alone (finding #3, B25).</li>
 * </ul>
 */
class PaymentPipelineHardeningTest {

    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-09T03:30:00Z"), ZoneOffset.UTC);

    // Made at run time: the backend has no default webhook secret, and none is written here (BUG-022).
    private static final String WEBHOOK_SECRET = randomWebhookSecret();

    private final PaymentRepository paymentRepository = mock(PaymentRepository.class);
    private final PaymentWebhookEventRepository webhookRepository = mock(PaymentWebhookEventRepository.class);
    private final PaymentRefundRepository refundRepository = mock(PaymentRefundRepository.class);
    private final OrderApi orderApi = mock(OrderApi.class);
    private final AuditApi auditApi = mock(AuditApi.class);
    private final ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
    private final PaymentService paymentService = new PaymentService(
            paymentRepository, webhookRepository, refundRepository, orderApi, auditApi,
            new ObjectMapper().registerModule(new JavaTimeModule()), publisher, CLOCK,
            TransactionOperations.withoutTransaction(), WEBHOOK_SECRET, false);

    private final UUID orderId = UUID.randomUUID();
    private final UUID branchId = UUID.randomUUID();

    private OrderForPaymentDto order(String status, String paymentStatus, String paymentMethod) {
        OrderForPaymentDto order = new OrderForPaymentDto(
                orderId, "ORD-000900", UUID.randomUUID(), branchId, status, paymentStatus,
                new BigDecimal("450000.00"), "VND", paymentMethod);
        when(orderApi.lockOrderForPaymentOrThrow(orderId)).thenReturn(order);
        when(orderApi.getOrderForPaymentOrThrow(orderId)).thenReturn(order);
        return order;
    }

    private VerifiedGatewayEvent capture(String transactionId) {
        return new VerifiedGatewayEvent(
                "vnpay", "vnpay:" + transactionId, transactionId, orderId, "CAPTURED", "450000.00", "VND");
    }

    @Test
    void test062_sandboxRouteIsClosedByDefaultAndCodOrdersCannotBePaidByAGatewayEvent() {
        PaymentService service = mock(PaymentService.class);
        PaymentController closed = new PaymentController(
                service, mock(BranchAuthorizationGuard.class), mock(IdempotencyExecutor.class), false);
        assertThatThrownBy(() -> closed.receivePaymentWebhook("sandbox-hmac", "sig", "{}"))
                .isInstanceOfSatisfying(FlowerChainException.class,
                        problem -> assertThat(problem.getStatus().value()).isEqualTo(404));
        verify(service, never()).processWebhook(any(), any(), any());
        // The service refuses it too, for any other caller of the module API (re-review finding 3).
        assertThatThrownBy(() -> paymentService.processWebhook("sandbox-hmac", "sig", "{}"))
                .isInstanceOfSatisfying(FlowerChainException.class,
                        problem -> assertThat(problem.getStatus().value()).isEqualTo(404));

        // Even a correctly signed event never pays a cash-on-delivery order.
        order("CONFIRMED", "UNPAID", "COD");
        assertThatThrownBy(() -> paymentService.processVerifiedGatewayEvent(capture("14226112")))
                .isInstanceOfSatisfying(FlowerChainException.class, problem -> {
                    assertThat(problem.getStatus().value()).isEqualTo(409);
                    assertThat(problem.getErrorCode()).isEqualTo("ORDER_NOT_ONLINE_PAYMENT");
                });
        verify(webhookRepository, never()).saveAndFlush(any());
        verify(paymentRepository, never()).saveAndFlush(any());
        verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());
    }

    @Test
    void test063_captureForCancelledOrderIsKeptForRefundAndRefundingItLeavesTheOrderAlone() {
        order("CANCELLED", "UNPAID", "ONLINE_GATEWAY");

        var ack = paymentService.processVerifiedGatewayEvent(capture("14226999"));

        assertThat(ack.outcome()).isEqualTo("NEEDS_REFUND");
        ArgumentCaptor<PaymentEntity> kept = ArgumentCaptor.forClass(PaymentEntity.class);
        verify(paymentRepository).saveAndFlush(kept.capture());
        PaymentEntity payment = kept.getValue();
        assertThat(payment.getStatus()).isEqualTo("NEEDS_REFUND");
        assertThat(payment.getAmount()).isEqualByComparingTo("450000.00");
        assertThat(payment.getCapturedAt()).isNotNull();
        verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());

        ArgumentCaptor<AuditEntryCommand> audit = ArgumentCaptor.forClass(AuditEntryCommand.class);
        verify(auditApi).record(audit.capture());
        assertThat(audit.getValue().action()).isEqualTo("PAYMENT_NEEDS_REFUND");
        assertThat(audit.getValue().branchId()).isEqualTo(branchId);
        ArgumentCaptor<PaymentNeedsRefundEvent> event = ArgumentCaptor.forClass(PaymentNeedsRefundEvent.class);
        verify(publisher).publishEvent(event.capture());
        assertThat(event.getValue().processingBranchId()).isEqualTo(branchId);

        // Staff refund it in full: the payment becomes REFUNDED, the cancelled order's payment status is untouched.
        // BUG-012: a refund locks the order first, then reads the payment with its own lock.
        when(paymentRepository.findOrderIdById(payment.getId())).thenReturn(Optional.of(orderId));
        when(paymentRepository.findByIdForUpdate(payment.getId())).thenReturn(Optional.of(payment));
        when(refundRepository.findByPaymentId(payment.getId())).thenReturn(List.of());
        when(refundRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        paymentService.createRefund(
                payment.getId(), "450000.00", "Late capture for a cancelled order", null, UUID.randomUUID(), false,
                Set.of(branchId));
        assertThat(payment.getStatus()).isEqualTo("REFUNDED");
        verify(orderApi, never()).recordOrderRefunded(any(), any(), org.mockito.ArgumentMatchers.anyBoolean(), any(), any());
    }

    @Test
    void test063_refundedOrPartlyRefundedOrdersAndFailedTransactionsNeverGetPaidAgain() {
        // Re-review finding 1 (also BUG-036): only PENDING_PAYMENT + UNPAID can be paid. A late capture for a paid
        // and then refunded order is new money, kept as NEEDS_REFUND; the order keeps its refund status.
        for (String paymentStatus : List.of("PARTIALLY_REFUNDED", "REFUNDED")) {
            org.mockito.Mockito.reset(paymentRepository, orderApi, publisher);
            order("CONFIRMED", paymentStatus, "ONLINE_GATEWAY");
            assertThat(paymentService.processVerifiedGatewayEvent(capture("late-" + paymentStatus)).outcome())
                    .isEqualTo("NEEDS_REFUND");
            verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());
            verify(publisher).publishEvent(any(PaymentNeedsRefundEvent.class));
        }

        // A transaction first reported FAILED, then CAPTURED after the order was cancelled: the same row becomes
        // NEEDS_REFUND instead of CAPTURED.
        org.mockito.Mockito.reset(paymentRepository, orderApi, publisher);
        order("CANCELLED", "UNPAID", "ONLINE_GATEWAY");
        PaymentEntity failed = new PaymentEntity(UUID.randomUUID(), orderId, "vnpay", "ONLINE_GATEWAY", "14227000",
                "FAILED", new BigDecimal("450000.00"), "VND", null, Instant.now(CLOCK));
        when(paymentRepository.findByProviderAndProviderTransactionId("vnpay", "14227000"))
                .thenReturn(Optional.of(failed));
        assertThat(paymentService.processVerifiedGatewayEvent(capture("14227000")).outcome())
                .isEqualTo("NEEDS_REFUND");
        assertThat(failed.getStatus()).isEqualTo("NEEDS_REFUND");
        assertThat(failed.getCapturedAt()).isNotNull();
        verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());

        // A repeat of a capture already kept for a refund is stale, not a second refund.
        org.mockito.Mockito.reset(paymentRepository, publisher);
        when(paymentRepository.findByProviderAndProviderTransactionId("vnpay", "14227000"))
                .thenReturn(Optional.of(failed));
        assertThat(paymentService.processVerifiedGatewayEvent(
                        new VerifiedGatewayEvent("vnpay", "vnpay:14227000:retry", "14227000", orderId, "CAPTURED",
                                "450000.00", "VND")).outcome())
                .isEqualTo("IGNORED_STALE");
        verify(paymentRepository, never()).saveAndFlush(any());
        verify(publisher, never()).publishEvent(any(Object.class));
    }

    private static String randomWebhookSecret() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }
}
