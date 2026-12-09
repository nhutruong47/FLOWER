package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.inventory.api.InventoryApi;
import com.flowerchain.inventory.application.InventoryService;
import com.flowerchain.inventory.application.InventoryService.StockTransferLineInput;
import com.flowerchain.inventory.internal.BranchInventoryRepository;
import com.flowerchain.inventory.internal.GoodsReceiptLineRepository;
import com.flowerchain.inventory.internal.GoodsReceiptRepository;
import com.flowerchain.inventory.internal.InventoryMovementRepository;
import com.flowerchain.inventory.internal.StockAdjustmentRepository;
import com.flowerchain.inventory.internal.StockTransferLineRepository;
import com.flowerchain.inventory.internal.StockTransferRepository;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.internal.OrderLineRepository;
import com.flowerchain.order.internal.OrderRepository;
import com.flowerchain.order.internal.OrderStatusHistoryRepository;
import com.flowerchain.payment.api.PaymentApi.WebhookAckDto;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.payment.internal.PaymentRefundRepository;
import com.flowerchain.payment.internal.PaymentRepository;
import com.flowerchain.payment.internal.PaymentWebhookEventRepository;
import com.flowerchain.shared.api.FlowerChainException;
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
import java.util.function.Consumer;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Follow-ups of the security review of {@code 20b30c6}: TEST-046 (unit part: every path that changes an order takes
 * the row lock, BUG-012), TEST-047 (the webhook currency must be the order's, BUG-013) and TEST-048 (a repeated
 * product is refused on dispatch and receipt too, BUG-026).
 */
class ReviewFollowUpsUnitTest {

    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-04T09:00:00Z"), ZoneOffset.UTC);

    /** Made at run time: no webhook secret is written in the repository (BUG-022). */
    private static String randomSecret() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private static void refusedWith(Throwable thrown, int status, String errorCode) {
        assertThat(thrown).isInstanceOf(FlowerChainException.class);
        FlowerChainException refused = (FlowerChainException) thrown;
        assertThat(refused.getStatus().value()).isEqualTo(status);
        if (errorCode != null) {
            assertThat(refused.getErrorCode()).isEqualTo(errorCode);
        }
    }

    @Nested
    class Test046OrderRowLock {

        private final OrderRepository orderRepository = mock(OrderRepository.class);
        private final OrderService orderService = new OrderService(orderRepository, mock(OrderLineRepository.class),
                mock(OrderStatusHistoryRepository.class), mock(BranchApi.class), mock(CustomerApi.class),
                mock(CatalogApi.class), mock(InventoryApi.class), mock(AuditApi.class),
                mock(ApplicationEventPublisher.class), CLOCK);

        /**
         * The order is read with the row lock, before its status is read, and never without it. The order is missing
         * here, so each call ends at that read with 404.
         */
        private void takesTheLockFirst(Consumer<UUID> change) {
            UUID orderId = UUID.randomUUID();
            when(orderRepository.findByIdForUpdate(orderId)).thenReturn(Optional.empty());
            Throwable thrown = org.assertj.core.api.Assertions.catchThrowable(() -> change.accept(orderId));
            refusedWith(thrown, 404, null);
            verify(orderRepository).findByIdForUpdate(orderId);
            verify(orderRepository, never()).findById(any());
        }

        @Test
        void test046_aStaffStatusChangeLocksTheOrder() {
            takesTheLockFirst(id -> orderService.transitionOrderStatusByStaff(
                    id, "PREPARING", null, UUID.randomUUID(), true, Set.of()));
        }

        @Test
        void test046_aReassignLocksTheOrder() {
            takesTheLockFirst(id -> orderService.reassignOrderBranch(
                    id, UUID.randomUUID(), "Chi nhánh gần khách hơn", UUID.randomUUID()));
        }

        @Test
        void test046_markingTheOrderPaidLocksTheOrder() {
            takesTheLockFirst(id -> orderService.markOrderPaidByVerifiedWebhook(id, UUID.randomUUID(), "txn_046"));
        }

        @Test
        void test046_recordingARefundLocksTheOrder() {
            takesTheLockFirst(id -> orderService.recordOrderRefunded(
                    id, new BigDecimal("100000.00"), false, UUID.randomUUID(), "Khách đổi ý"));
        }

        @Test
        void test046_aRefundLocksTheOrderBeforeItReadsTheRefunds() {
            PaymentRepository paymentRepository = mock(PaymentRepository.class);
            PaymentRefundRepository refundRepository = mock(PaymentRefundRepository.class);
            OrderApi orderApi = mock(OrderApi.class);
            PaymentService paymentService = new PaymentService(paymentRepository,
                    mock(PaymentWebhookEventRepository.class), refundRepository, orderApi, mock(AuditApi.class),
                    new ObjectMapper(), mock(ApplicationEventPublisher.class), CLOCK,
                    TransactionOperations.withoutTransaction(), randomSecret(), true);
            UUID paymentId = UUID.randomUUID();
            UUID orderId = UUID.randomUUID();
            when(paymentRepository.findOrderIdById(paymentId)).thenReturn(Optional.of(orderId));
            when(orderApi.lockOrderForPaymentOrThrow(orderId)).thenThrow(FlowerChainException.notFound("Order not found."));

            assertThatThrownBy(() -> paymentService.createRefund(
                    paymentId, "100000.00", "Khách đổi ý", null, UUID.randomUUID(), true, Set.of()))
                    .isInstanceOf(FlowerChainException.class);
            verify(orderApi).lockOrderForPaymentOrThrow(orderId);
            verify(orderApi, never()).getOrderForPaymentOrThrow(any());
            // The payment is read only after the order is locked, and then with its own lock.
            verify(paymentRepository, never()).findById(any());
            verify(paymentRepository, never()).findByIdForUpdate(any());
            verifyNoInteractions(refundRepository);
        }
    }

    @Nested
    class Test047WebhookCurrency {

        private final PaymentRepository paymentRepository = mock(PaymentRepository.class);
        private final OrderApi orderApi = mock(OrderApi.class);
        private final PaymentService paymentService = new PaymentService(paymentRepository,
                mock(PaymentWebhookEventRepository.class), mock(PaymentRefundRepository.class), orderApi,
                mock(AuditApi.class), new ObjectMapper().registerModule(new JavaTimeModule()),
                mock(ApplicationEventPublisher.class), CLOCK, TransactionOperations.withoutTransaction(),
                randomSecret(), true);
        private final UUID orderId = UUID.randomUUID();

        private String webhook(String currencyField) {
            return """
                    {"eventId": "evt_047_%s", "transactionId": "txn_047_%s", "orderId": "%s",
                     "status": "CAPTURED", "amount": "350000.00", %s "occurredAt": "2026-12-04T09:00:00Z"}
                    """.formatted(orderId, orderId, orderId, currencyField);
        }

        private WebhookAckDto send(String body) {
            return paymentService.processWebhook("sandbox-hmac", paymentService.computeHmacSignature(body), body);
        }

        private void orderOf350000Vnd() {
            when(orderApi.lockOrderForPaymentOrThrow(orderId)).thenReturn(new OrderForPaymentDto(orderId, "ORD-047",
                    UUID.randomUUID(), UUID.randomUUID(), "PENDING_PAYMENT", "UNPAID", new BigDecimal("350000.00"),
                    "VND", "ONLINE_GATEWAY"));
        }

        /** BUG-013 case (b): the right number in another currency is refused and pays nothing. */
        @ParameterizedTest
        @ValueSource(strings = {"USD", "EUR", "VN", "VNDX"})
        void test047_aWebhookInAnotherCurrencyIsRefusedAndPaysNothing(String currency) {
            orderOf350000Vnd();
            Throwable thrown = org.assertj.core.api.Assertions.catchThrowable(
                    () -> send(webhook("\"currencyCode\": \"" + currency + "\",")));
            refusedWith(thrown, 400, "WEBHOOK_CURRENCY_MISMATCH");
            assertThat(thrown.getMessage()).doesNotContain("350000");
            verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());
            verify(paymentRepository, never()).save(any());
            verify(paymentRepository, never()).saveAndFlush(any());
        }

        /** A missing currency no longer defaults to the order's: it is refused before the order is read. */
        @ParameterizedTest
        @ValueSource(strings = {"", "\"currencyCode\": null,", "\"currencyCode\": \" \","})
        void test047_aWebhookWithoutACurrencyIsRefusedBeforeTheOrderIsRead(String currencyField) {
            Throwable thrown = org.assertj.core.api.Assertions.catchThrowable(() -> send(webhook(currencyField)));
            refusedWith(thrown, 400, "INVALID_WEBHOOK_PAYLOAD");
            verify(orderApi, never()).lockOrderForPaymentOrThrow(any());
        }

        @ParameterizedTest
        @ValueSource(strings = {"VND", "vnd", " VND "})
        void test047_aWebhookInTheOrderCurrencyPaysTheOrder(String currency) {
            orderOf350000Vnd();
            WebhookAckDto ack = send(webhook("\"currencyCode\": \"" + currency + "\","));
            assertThat(ack.outcome()).isEqualTo("PROCESSED");
            verify(orderApi).markOrderPaidByVerifiedWebhook(any(), any(), any());
        }

        /**
         * TEST-049 (BUG-036): a new capture for an order that was paid or refunded, in full or in part, does not mark
         * the order paid again over its refund. Since the TASK-044 security re-review (finding 1, B25) the money is
         * kept as a NEEDS_REFUND payment for staff to refund, not dropped as stale.
         */
        @ParameterizedTest
        @ValueSource(strings = {"REFUNDED", "PARTIALLY_REFUNDED", "PAID"})
        void test049_aNewCaptureForAnOrderThatIsNoLongerUnpaidDoesNotPayItAgain(String paymentStatus) {
            when(orderApi.lockOrderForPaymentOrThrow(orderId)).thenReturn(new OrderForPaymentDto(orderId, "ORD-049",
                    UUID.randomUUID(), UUID.randomUUID(), "CONFIRMED", paymentStatus, new BigDecimal("350000.00"),
                    "VND", "ONLINE_GATEWAY"));
            WebhookAckDto ack = send(webhook("\"currencyCode\": \"VND\","));
            assertThat(ack.outcome()).isEqualTo("NEEDS_REFUND");
            verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());
            verify(orderApi, never()).recordOrderRefunded(any(), any(), anyBoolean(), any(), any());
        }
    }

    @Nested
    class Test048TransferDuplicates {

        private final StockTransferRepository transferRepository = mock(StockTransferRepository.class);
        private final BranchInventoryRepository inventoryRepository = mock(BranchInventoryRepository.class);
        private final InventoryMovementRepository movementRepository = mock(InventoryMovementRepository.class);
        private final InventoryService inventoryService = new InventoryService(inventoryRepository, movementRepository,
                mock(GoodsReceiptRepository.class), mock(GoodsReceiptLineRepository.class),
                mock(StockAdjustmentRepository.class), transferRepository, mock(StockTransferLineRepository.class),
                mock(BranchApi.class), mock(CatalogApi.class), CLOCK);
        private final UUID rose = UUID.randomUUID();
        private final UUID lily = UUID.randomUUID();

        private List<List<StockTransferLineInput>> repeatedLines() {
            return List.of(
                    List.of(new StockTransferLineInput(rose, 2, null), new StockTransferLineInput(rose, 3, null)),
                    List.of(new StockTransferLineInput(rose, 1, null), new StockTransferLineInput(lily, 1, null),
                            new StockTransferLineInput(rose, 1, null)),
                    java.util.Arrays.asList(new StockTransferLineInput(rose, 1, null), null),
                    List.of(new StockTransferLineInput(null, 1, null)));
        }

        /** Refused before the transfer is locked, so no stock row is read, changed or audited. */
        @Test
        void test048_dispatchAndReceiptRefuseARepeatedProductBeforeTheTransferIsLocked() {
            UUID transferId = UUID.randomUUID();
            for (List<StockTransferLineInput> lines : repeatedLines()) {
                refusedWith(org.assertj.core.api.Assertions.catchThrowable(() -> inventoryService.dispatchStockTransfer(
                        transferId, null, lines, UUID.randomUUID(), true, Set.of())), 400, "DUPLICATE_TRANSFER_PRODUCT");
                refusedWith(org.assertj.core.api.Assertions.catchThrowable(() -> inventoryService.receiveStockTransfer(
                        transferId, null, lines, UUID.randomUUID(), true, Set.of())), 400, "DUPLICATE_TRANSFER_PRODUCT");
            }
            verify(transferRepository, never()).findByIdForUpdate(any());
            verifyNoInteractions(inventoryRepository, movementRepository);
        }

        @Test
        void test048_createStillRefusesARepeatedProduct() {
            for (List<StockTransferLineInput> lines : repeatedLines()) {
                refusedWith(org.assertj.core.api.Assertions.catchThrowable(() -> inventoryService.createStockTransfer(
                        UUID.randomUUID(), UUID.randomUUID(), null, lines, UUID.randomUUID())),
                        400, "DUPLICATE_TRANSFER_PRODUCT");
            }
            verify(transferRepository, never()).save(any());
        }

        /** Branch scope is still checked first: a caller outside the branch learns nothing about the lines. */
        @Test
        void test048_aCallerOutsideTheBranchIsRefusedBeforeTheLinesAreChecked() {
            UUID transferId = UUID.randomUUID();
            UUID sourceBranch = UUID.randomUUID();
            when(transferRepository.findSourceBranchId(transferId)).thenReturn(Optional.of(sourceBranch));
            List<StockTransferLineInput> repeated = repeatedLines().get(0);
            refusedWith(org.assertj.core.api.Assertions.catchThrowable(() -> inventoryService.dispatchStockTransfer(
                    transferId, null, repeated, UUID.randomUUID(), false, Set.of(UUID.randomUUID()))), 403, null);
        }
    }
}
