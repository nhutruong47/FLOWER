package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.audit.api.AuditEntryCommand;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.branch.application.BranchService;
import com.flowerchain.branch.internal.BranchEntity;
import com.flowerchain.branch.internal.BranchRepository;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.catalog.api.ProductSnapshotForBranch;
import com.flowerchain.catalog.application.CatalogService;
import com.flowerchain.catalog.internal.BranchProductPriceEntity;
import com.flowerchain.catalog.internal.BranchProductPriceRepository;
import com.flowerchain.catalog.internal.ProductCategoryRepository;
import com.flowerchain.catalog.internal.ProductEntity;
import com.flowerchain.catalog.internal.ProductRepository;
import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.inventory.api.InventoryApi;
import com.flowerchain.inventory.application.InventoryService;
import com.flowerchain.inventory.internal.BranchInventoryEntity;
import com.flowerchain.inventory.internal.BranchInventoryRepository;
import com.flowerchain.inventory.internal.GoodsReceiptLineRepository;
import com.flowerchain.inventory.internal.GoodsReceiptRepository;
import com.flowerchain.inventory.internal.InventoryMovementEntity;
import com.flowerchain.inventory.internal.InventoryMovementRepository;
import com.flowerchain.inventory.internal.StockAdjustmentRepository;
import com.flowerchain.inventory.internal.StockTransferEntity;
import com.flowerchain.inventory.internal.StockTransferLineEntity;
import com.flowerchain.inventory.internal.StockTransferLineRepository;
import com.flowerchain.inventory.internal.StockTransferRepository;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.application.OrderService.OrderItemInputDto;
import com.flowerchain.order.application.OrderService.OrderQuoteDto;
import com.flowerchain.order.internal.OrderLineRepository;
import com.flowerchain.order.internal.OrderRepository;
import com.flowerchain.order.internal.OrderStatusHistoryRepository;
import com.flowerchain.payment.api.PaymentApi.PaymentNeedsRefundEvent;
import com.flowerchain.payment.api.PaymentApi.PaymentVerifiedEvent;
import com.flowerchain.payment.api.PaymentApi.WebhookAckDto;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.payment.internal.PaymentEntity;
import com.flowerchain.payment.internal.PaymentRefundRepository;
import com.flowerchain.payment.internal.PaymentRepository;
import com.flowerchain.payment.internal.PaymentWebhookEventEntity;
import com.flowerchain.payment.internal.PaymentWebhookEventRepository;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionOperations;

class FlowerChainBaselineRulesUnitTest {

    // Made at run time: the backend has no default webhook secret, and none is written here (BUG-022).
    private static final String WEBHOOK_SECRET = TestSecrets.randomWebhookSecret();

    private static final Clock FIXED_CLOCK =
            Clock.fixed(Instant.parse("2026-11-24T09:00:00Z"), ZoneOffset.UTC);

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void test004_and_test005_branchSpecificPricingIsolationAndPriceChangeAuditTrail() {
        ProductCategoryRepository categoryRepo = mock(ProductCategoryRepository.class);
        ProductRepository productRepo = mock(ProductRepository.class);
        BranchProductPriceRepository priceRepo = mock(BranchProductPriceRepository.class);
        BranchApi branchApi = mock(BranchApi.class);
        AuditApi auditApi = mock(AuditApi.class);

        CatalogService catalogService = new CatalogService(
                categoryRepo, productRepo, priceRepo, branchApi, auditApi, FIXED_CLOCK);

        UUID branchA = UUID.randomUUID();
        UUID branchB = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        UUID staffId = UUID.randomUUID();

        ProductEntity product = new ProductEntity(
                productId,
                UUID.randomUUID(),
                "BOUQUET-ROSE-01",
                "Red Rose Bouquet",
                "12 stems",
                null,
                "BOUQUET",
                "ACTIVE",
                null,
                null,
                Instant.now(FIXED_CLOCK));

        when(productRepo.findById(productId)).thenReturn(Optional.of(product));
        when(priceRepo.save(any(BranchProductPriceEntity.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        // Configure Branch A price = 500000.00 and Branch B price = 550000.00
        BranchProductPriceEntity priceEntityA = new BranchProductPriceEntity(
                UUID.randomUUID(),
                branchA,
                productId,
                new BigDecimal("500000.00"),
                "VND",
                true,
                staffId,
                Instant.now(FIXED_CLOCK));
        BranchProductPriceEntity priceEntityB = new BranchProductPriceEntity(
                UUID.randomUUID(),
                branchB,
                productId,
                new BigDecimal("550000.00"),
                "VND",
                true,
                staffId,
                Instant.now(FIXED_CLOCK));

        when(priceRepo.findByBranchIdAndProductId(branchA, productId))
                .thenReturn(Optional.of(priceEntityA));
        when(priceRepo.findByBranchIdAndProductId(branchB, productId))
                .thenReturn(Optional.of(priceEntityB));

        // Update Branch A price to 480000.00
        var updatedA = catalogService.upsertBranchPrice(
                branchA, productId, new BigDecimal("480000"), true, staffId);

        assertThat(updatedA.unitPrice()).isEqualTo("480000.00");

        // Verify Branch B price remains 550000.00 (TEST-004)
        ProductSnapshotForBranch snapB =
                catalogService.getSellableProductSnapshotForBranchOrThrow(branchB, productId);
        assertThat(snapB.unitPrice()).isEqualByComparingTo("550000.00");

        // Verify price change audit entry recorded with old and new price (TEST-005)
        ArgumentCaptor<AuditEntryCommand> auditCaptor = ArgumentCaptor.forClass(AuditEntryCommand.class);
        verify(auditApi).record(auditCaptor.capture());
        AuditEntryCommand cmd = auditCaptor.getValue();
        assertThat(cmd.category()).isEqualTo("PRICE_CHANGE");
        assertThat(cmd.branchId()).isEqualTo(branchA);
        assertThat(cmd.actorId()).isEqualTo(staffId);
        assertThat(cmd.oldValuesJson()).contains("500000.00");
        assertThat(cmd.newValuesJson()).contains("480000.00");
    }

    @Test
    void test011_forgedOrMissingWebhookSignatureRejectedWithZeroSideEffects() {
        PaymentRepository paymentRepo = mock(PaymentRepository.class);
        PaymentWebhookEventRepository webhookRepo = mock(PaymentWebhookEventRepository.class);
        PaymentRefundRepository refundRepo = mock(PaymentRefundRepository.class);
        OrderApi orderApi = mock(OrderApi.class);
        AuditApi auditApi = mock(AuditApi.class);
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule());

        PaymentService paymentService = new PaymentService(
                paymentRepo,
                webhookRepo,
                refundRepo,
                orderApi,
                auditApi,
                mapper,
                publisher,
                FIXED_CLOCK,
                TransactionOperations.withoutTransaction(),
                WEBHOOK_SECRET,
                true);

        String rawPayload = """
                {
                  "eventId": "evt_1001",
                  "transactionId": "txn_1001",
                  "orderId": "%s",
                  "status": "CAPTURED",
                  "amount": "500000.00",
                  "currencyCode": "VND",
                  "occurredAt": "2026-11-24T09:00:00Z"
                }
                """.formatted(UUID.randomUUID());

        // Missing signature -> 401 WEBHOOK_SIGNATURE_INVALID
        assertThatThrownBy(() -> paymentService.processWebhook("sandbox-hmac", null, rawPayload))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> {
                    FlowerChainException fce = (FlowerChainException) ex;
                    assertThat(fce.getStatus().value()).isEqualTo(401);
                    assertThat(fce.getErrorCode()).isEqualTo("WEBHOOK_SIGNATURE_INVALID");
                });

        // Forged signature -> 401 WEBHOOK_SIGNATURE_INVALID
        assertThatThrownBy(() -> paymentService.processWebhook(
                        "sandbox-hmac",
                        "sha256=0000000000000000000000000000000000000000000000000000000000000000",
                        rawPayload))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> {
                    FlowerChainException fce = (FlowerChainException) ex;
                    assertThat(fce.getStatus().value()).isEqualTo(401);
                    assertThat(fce.getErrorCode()).isEqualTo("WEBHOOK_SIGNATURE_INVALID");
                });

        verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());
        verify(paymentRepo, never()).saveAndFlush(any());
        verify(webhookRepo, never()).saveAndFlush(any());
    }

    @Test
    void test012_idempotentDuplicateWebhookProcessedExactlyOnce() {
        PaymentRepository paymentRepo = mock(PaymentRepository.class);
        PaymentWebhookEventRepository webhookRepo = mock(PaymentWebhookEventRepository.class);
        PaymentRefundRepository refundRepo = mock(PaymentRefundRepository.class);
        OrderApi orderApi = mock(OrderApi.class);
        AuditApi auditApi = mock(AuditApi.class);
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        ObjectMapper mapper = new ObjectMapper().registerModule(new JavaTimeModule());

        PaymentService paymentService = new PaymentService(
                paymentRepo,
                webhookRepo,
                refundRepo,
                orderApi,
                auditApi,
                mapper,
                publisher,
                FIXED_CLOCK,
                TransactionOperations.withoutTransaction(),
                WEBHOOK_SECRET,
                true);

        UUID orderId = UUID.randomUUID();
        String rawPayload = """
                {
                  "eventId": "evt_2002",
                  "transactionId": "txn_2002",
                  "orderId": "%s",
                  "status": "CAPTURED",
                  "amount": "535000.00",
                  "currencyCode": "VND",
                  "occurredAt": "2026-11-24T09:00:00Z"
                }
                """.formatted(orderId);
        String validSignature = paymentService.computeHmacSignature(rawPayload);

        when(orderApi.lockOrderForPaymentOrThrow(orderId))
                .thenReturn(new OrderForPaymentDto(
                        orderId,
                        "ORD-2002",
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        "PENDING_PAYMENT",
                        "UNPAID",
                        new BigDecimal("535000.00"),
                        "VND",
                        "ONLINE_GATEWAY"));

        // First delivery -> PROCESSED
        when(webhookRepo.findByProviderAndProviderEventId("sandbox-hmac", "evt_2002"))
                .thenReturn(Optional.empty());
        WebhookAckDto firstAck = paymentService.processWebhook("sandbox-hmac", validSignature, rawPayload);
        assertThat(firstAck.outcome()).isEqualTo("PROCESSED");

        // Second delivery -> ALREADY_PROCESSED_IDEMPOTENT
        when(webhookRepo.findByProviderAndProviderEventId("sandbox-hmac", "evt_2002"))
                .thenReturn(Optional.of(new PaymentWebhookEventEntity(
                        UUID.randomUUID(),
                        "sandbox-hmac",
                        "evt_2002",
                        "txn_2002",
                        orderId,
                        true,
                        "PROCESSED",
                        Instant.now(FIXED_CLOCK))));

        WebhookAckDto secondAck = paymentService.processWebhook("sandbox-hmac", validSignature, rawPayload);
        assertThat(secondAck.outcome()).isEqualTo("ALREADY_PROCESSED_IDEMPOTENT");

        // Verify order was marked paid only ONCE
        verify(orderApi, times(1)).markOrderPaidByVerifiedWebhook(eq(orderId), any(), eq("txn_2002"));
    }

    @Test
    void test012_duplicateRejectedByTheUniqueConstraintIsAcknowledgedButOtherIntegrityErrorsAreNot() {
        // BUG-006: a concurrent duplicate passes the existence check, then loses the insert race.
        PaymentRepository paymentRepo = mock(PaymentRepository.class);
        PaymentWebhookEventRepository webhookRepo = mock(PaymentWebhookEventRepository.class);
        OrderApi orderApi = mock(OrderApi.class);
        PaymentService paymentService = new PaymentService(
                paymentRepo,
                webhookRepo,
                mock(PaymentRefundRepository.class),
                orderApi,
                mock(AuditApi.class),
                new ObjectMapper().registerModule(new JavaTimeModule()),
                mock(ApplicationEventPublisher.class),
                FIXED_CLOCK,
                TransactionOperations.withoutTransaction(),
                WEBHOOK_SECRET,
                true);

        UUID orderId = UUID.randomUUID();
        when(orderApi.lockOrderForPaymentOrThrow(orderId))
                .thenReturn(new OrderForPaymentDto(
                        orderId,
                        "ORD-3003",
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        "PENDING_PAYMENT",
                        "UNPAID",
                        new BigDecimal("535000.00"),
                        "VND",
                        "ONLINE_GATEWAY"));
        when(webhookRepo.saveAndFlush(any()))
                .thenThrow(new DataIntegrityViolationException("uq_payment_webhook_provider_event_id"));

        String duplicatePayload = webhookPayload("evt_3003", "txn_3003", orderId);
        when(webhookRepo.findByProviderAndProviderEventId("sandbox-hmac", "evt_3003"))
                .thenReturn(Optional.empty())
                .thenReturn(Optional.of(new PaymentWebhookEventEntity(
                        UUID.randomUUID(),
                        "sandbox-hmac",
                        "evt_3003",
                        "txn_3003",
                        orderId,
                        true,
                        "PROCESSED",
                        Instant.now(FIXED_CLOCK))));

        WebhookAckDto ack = paymentService.processWebhook(
                "sandbox-hmac", paymentService.computeHmacSignature(duplicatePayload), duplicatePayload);

        assertThat(ack.outcome()).isEqualTo("ALREADY_PROCESSED_IDEMPOTENT");
        verify(paymentRepo, never()).saveAndFlush(any());
        verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());

        // No committed event or payment explains the violation: the error must not be hidden.
        String otherPayload = webhookPayload("evt_3004", "txn_3004", orderId);
        assertThatThrownBy(() -> paymentService.processWebhook(
                        "sandbox-hmac", paymentService.computeHmacSignature(otherPayload), otherPayload))
                .isInstanceOf(DataIntegrityViolationException.class);
        verify(paymentRepo, never()).saveAndFlush(any());
    }

    @Test
    void test012_bug007_secondCaptureForAlreadyPaidOrderIsKeptAsNeedsRefundAndNeverPaysTheOrderAgain() {
        PaymentRepository paymentRepo = mock(PaymentRepository.class);
        PaymentWebhookEventRepository webhookRepo = mock(PaymentWebhookEventRepository.class);
        OrderApi orderApi = mock(OrderApi.class);
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        PaymentService paymentService = new PaymentService(
                paymentRepo,
                webhookRepo,
                mock(PaymentRefundRepository.class),
                orderApi,
                mock(AuditApi.class),
                new ObjectMapper().registerModule(new JavaTimeModule()),
                publisher,
                FIXED_CLOCK,
                TransactionOperations.withoutTransaction(),
                WEBHOOK_SECRET,
                true);

        UUID orderId = UUID.randomUUID();
        when(orderApi.lockOrderForPaymentOrThrow(orderId))
                .thenReturn(new OrderForPaymentDto(
                        orderId,
                        "ORD-7007",
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        "CONFIRMED",
                        "PAID",
                        new BigDecimal("535000.00"),
                        "VND",
                        "ONLINE_GATEWAY"));

        String secondCapture = webhookPayload("evt_7007_b", "txn_7007_b", orderId);
        WebhookAckDto ack = paymentService.processWebhook(
                "sandbox-hmac", paymentService.computeHmacSignature(secondCapture), secondCapture);

        // Security review of TASK-044, finding #3: the second capture is money taken. It never pays the order again,
        // but it is kept as a NEEDS_REFUND payment and the branch is told, instead of being dropped.
        assertThat(ack.outcome()).isEqualTo("NEEDS_REFUND");
        verify(orderApi, times(1)).lockOrderForPaymentOrThrow(orderId);
        verify(webhookRepo, times(1)).saveAndFlush(any(PaymentWebhookEventEntity.class));
        org.mockito.ArgumentCaptor<PaymentEntity> kept = org.mockito.ArgumentCaptor.forClass(PaymentEntity.class);
        verify(paymentRepo, times(1)).saveAndFlush(kept.capture());
        assertThat(kept.getValue().getStatus()).isEqualTo("NEEDS_REFUND");
        assertThat(kept.getValue().getProviderTransactionId()).isEqualTo("txn_7007_b");
        verify(orderApi, never()).markOrderPaidByVerifiedWebhook(any(), any(), any());
        verify(publisher, never()).publishEvent(any(PaymentVerifiedEvent.class));
        verify(publisher, times(1)).publishEvent(any(PaymentNeedsRefundEvent.class));
    }

    @Test
    void test012_bug008_laterCapturedEventForFailedTransactionUpdatesPaymentAndMarksOrderPaid() {
        PaymentRepository paymentRepo = mock(PaymentRepository.class);
        PaymentWebhookEventRepository webhookRepo = mock(PaymentWebhookEventRepository.class);
        OrderApi orderApi = mock(OrderApi.class);
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        PaymentService paymentService = new PaymentService(
                paymentRepo,
                webhookRepo,
                mock(PaymentRefundRepository.class),
                orderApi,
                mock(AuditApi.class),
                new ObjectMapper().registerModule(new JavaTimeModule()),
                publisher,
                FIXED_CLOCK,
                TransactionOperations.withoutTransaction(),
                WEBHOOK_SECRET,
                true);

        UUID orderId = UUID.randomUUID();
        UUID existingPaymentId = UUID.randomUUID();
        PaymentEntity failedPayment = new PaymentEntity(
                existingPaymentId,
                orderId,
                "sandbox-hmac",
                "ONLINE_GATEWAY",
                "txn_8008",
                "FAILED",
                new BigDecimal("535000.00"),
                "VND",
                null,
                Instant.now(FIXED_CLOCK));

        when(webhookRepo.findByProviderAndProviderEventId("sandbox-hmac", "evt_8008_captured"))
                .thenReturn(Optional.empty());
        when(paymentRepo.findByProviderAndProviderTransactionId("sandbox-hmac", "txn_8008"))
                .thenReturn(Optional.of(failedPayment));
        when(orderApi.lockOrderForPaymentOrThrow(orderId))
                .thenReturn(new OrderForPaymentDto(
                        orderId,
                        "ORD-8008",
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        "PENDING_PAYMENT",
                        "UNPAID",
                        new BigDecimal("535000.00"),
                        "VND",
                        "ONLINE_GATEWAY"));

        String capturedPayload = webhookPayload("evt_8008_captured", "txn_8008", orderId);
        WebhookAckDto ack = paymentService.processWebhook(
                "sandbox-hmac", paymentService.computeHmacSignature(capturedPayload), capturedPayload);

        assertThat(ack.outcome()).isEqualTo("PROCESSED");
        assertThat(failedPayment.getStatus()).isEqualTo("CAPTURED");
        assertThat(failedPayment.getCapturedAt()).isNotNull();
        verify(webhookRepo, times(1)).saveAndFlush(any(PaymentWebhookEventEntity.class));
        verify(paymentRepo, times(1)).saveAndFlush(failedPayment);
        verify(orderApi, times(1)).markOrderPaidByVerifiedWebhook(orderId, existingPaymentId, "txn_8008");
        verify(publisher, times(1)).publishEvent(any(Object.class));
    }

    private static String webhookPayload(String eventId, String transactionId, UUID orderId) {
        return """
                {
                  "eventId": "%s",
                  "transactionId": "%s",
                  "orderId": "%s",
                  "status": "CAPTURED",
                  "amount": "535000.00",
                  "currencyCode": "VND",
                  "occurredAt": "2026-11-24T09:00:00Z"
                }
                """.formatted(eventId, transactionId, orderId);
    }

    @Test
    void test013_and_test014_crossBranchAccessDenialAndClientBranchIdTamperingRejected() {
        BranchAuthorizationGuard guard = new BranchAuthorizationGuard();
        UUID branchA = UUID.randomUUID();
        UUID branchB = UUID.randomUUID();

        FlowerChainPrincipal branchAStaff = FlowerChainPrincipal.staff(
                UUID.randomUUID(),
                "manager.branchA@flowerchain.vn",
                Set.of("BRANCH_MANAGER"),
                Set.of(branchA));
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(branchAStaff, null, List.of()));

        // Allowed for own Branch A
        assertThat(guard.assertCanAccessBranch(branchA).actorId()).isEqualTo(branchAStaff.actorId());

        // Denied for Branch B (REQ-011, REQ-012)
        assertThatThrownBy(() -> guard.assertCanAccessBranch(branchB))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> {
                    FlowerChainException fce = (FlowerChainException) ex;
                    assertThat(fce.getStatus().value()).isEqualTo(403);
                    assertThat(fce.getErrorCode()).isEqualTo("BRANCH_ACCESS_DENIED");
                });
    }

    @Test
    void test016_and_test017_nearestBranchWithSufficientStockSelectionAndRejectionWhenNoneStocked() {
        OrderRepository orderRepo = mock(OrderRepository.class);
        OrderLineRepository lineRepo = mock(OrderLineRepository.class);
        OrderStatusHistoryRepository historyRepo = mock(OrderStatusHistoryRepository.class);
        BranchRepository branchRepo = mock(BranchRepository.class);
        BranchService branchService = new BranchService(branchRepo, FIXED_CLOCK);
        CustomerApi customerApi = mock(CustomerApi.class);
        CatalogApi catalogApi = mock(CatalogApi.class);
        InventoryApi inventoryApi = mock(InventoryApi.class);
        AuditApi auditApi = mock(AuditApi.class);
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);

        OrderService orderService = new OrderService(
                orderRepo,
                lineRepo,
                historyRepo,
                branchService,
                customerApi,
                catalogApi,
                inventoryApi,
                auditApi,
                publisher,
                FIXED_CLOCK);

        UUID branchAId = UUID.randomUUID(); // ~1 km away
        UUID branchBId = UUID.randomUUID(); // ~4.5 km away
        UUID productId = UUID.randomUUID();

        BranchEntity branchA = new BranchEntity(
                branchAId,
                "HCM-D1",
                "District 1 Flagship",
                "10 Nguyen Hue",
                "District 1",
                "HCMC",
                "0901000001",
                new BigDecimal("10.775000"),
                new BigDecimal("106.700000"),
                new BigDecimal("10.00"),
                "08:00-21:00",
                "ACTIVE",
                Instant.now(FIXED_CLOCK));
        BranchEntity branchB = new BranchEntity(
                branchBId,
                "HCM-D3",
                "District 3 Studio",
                "200 Vo Van Tan",
                "District 3",
                "HCMC",
                "0901000002",
                new BigDecimal("10.805000"),
                new BigDecimal("106.680000"),
                new BigDecimal("10.00"),
                "08:00-21:00",
                "ACTIVE",
                Instant.now(FIXED_CLOCK));

        when(branchRepo.findByStatusOrderByCodeAsc("ACTIVE")).thenReturn(List.of(branchA, branchB));

        when(catalogApi.getSellableProductSnapshotForBranchOrThrow(branchAId, productId))
                .thenReturn(new ProductSnapshotForBranch(
                        productId,
                        UUID.randomUUID(),
                        branchAId,
                        "SKU-01",
                        "Orchid Pot",
                        "White orchid",
                        null,
                        "POT",
                        new BigDecimal("600000.00"),
                        "VND",
                        true));
        when(catalogApi.getSellableProductSnapshotForBranchOrThrow(branchBId, productId))
                .thenReturn(new ProductSnapshotForBranch(
                        productId,
                        UUID.randomUUID(),
                        branchBId,
                        "SKU-01",
                        "Orchid Pot",
                        "White orchid",
                        null,
                        "POT",
                        new BigDecimal("650000.00"),
                        "VND",
                        true));

        // Scenario 1 (TEST-016a): Both A (closer) and B have stock -> selects Branch A
        when(inventoryApi.findBranchesWithSufficientStock(
                        eq(List.of(branchAId, branchBId)), eq(Map.of(productId, 2))))
                .thenReturn(List.of(branchAId, branchBId));

        OrderQuoteDto quoteA = orderService.quoteOrder(
                branchAId,
                "DELIVERY",
                null,
                10.7760,
                106.7010,
                List.of(new OrderItemInputDto(productId, 2)));
        assertThat(quoteA.processingBranchId()).isEqualTo(branchAId);
        assertThat(quoteA.priceChangedFromBrowsingBranch()).isFalse();

        // Scenario 2 (TEST-016b & TEST-019): Branch A lacks stock, Branch B has stock -> selects Branch B and flags price difference
        when(inventoryApi.findBranchesWithSufficientStock(
                        eq(List.of(branchAId, branchBId)), eq(Map.of(productId, 2))))
                .thenReturn(List.of(branchBId));

        OrderQuoteDto quoteB = orderService.quoteOrder(
                branchAId,
                "DELIVERY",
                null,
                10.7760,
                106.7010,
                List.of(new OrderItemInputDto(productId, 2)));
        assertThat(quoteB.processingBranchId()).isEqualTo(branchBId);
        assertThat(quoteB.priceChangedFromBrowsingBranch()).isTrue();
        assertThat(quoteB.itemsSubtotal()).isEqualTo("1300000.00");

        // Scenario 3 (TEST-017): No branch has sufficient stock -> rejected with 409 INVENTORY_INSUFFICIENT_STOCK
        when(inventoryApi.findBranchesWithSufficientStock(
                        eq(List.of(branchAId, branchBId)), eq(Map.of(productId, 2))))
                .thenReturn(List.of());

        assertThatThrownBy(() -> orderService.quoteOrder(
                        branchAId,
                        "DELIVERY",
                        null,
                        10.7760,
                        106.7010,
                        List.of(new OrderItemInputDto(productId, 2))))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> {
                    FlowerChainException fce = (FlowerChainException) ex;
                    assertThat(fce.getStatus().value()).isEqualTo(409);
                    assertThat(fce.getErrorCode()).isEqualTo("INVENTORY_INSUFFICIENT_STOCK");
                });
    }

    @Test
    void test025_changedProcessingBranchRejectsUnchangedTotalBeforeCreatingOrder() {
        UUID customerId = UUID.randomUUID();
        UUID quotedBranchId = UUID.randomUUID();
        UUID stockedBranchId = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        var items = List.of(new OrderItemInputDto(productId, 1));
        OrderRepository orderRepo = mock(OrderRepository.class);
        OrderLineRepository lineRepo = mock(OrderLineRepository.class);
        OrderStatusHistoryRepository historyRepo = mock(OrderStatusHistoryRepository.class);
        AuditApi auditApi = mock(AuditApi.class);
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        BranchApi branchApi = mock(BranchApi.class);
        CatalogApi catalogApi = mock(CatalogApi.class);
        InventoryApi inventoryApi = mock(InventoryApi.class);
        OrderService orderService = new OrderService(
                orderRepo, lineRepo, historyRepo, branchApi, mock(CustomerApi.class),
                catalogApi, inventoryApi, auditApi, publisher, FIXED_CLOCK);

        BranchDto quotedBranch = mock(BranchDto.class);
        when(quotedBranch.id()).thenReturn(quotedBranchId);
        BranchDto stockedBranch = mock(BranchDto.class);
        when(stockedBranch.id()).thenReturn(stockedBranchId);
        when(branchApi.findActiveBranchesCoveringLocationOrderedByDistance(10.775, 106.7))
                .thenReturn(List.of(quotedBranch, stockedBranch));
        when(inventoryApi.findBranchesWithSufficientStock(
                        List.of(quotedBranchId, stockedBranchId), Map.of(productId, 1)))
                .thenReturn(List.of(quotedBranchId), List.of(stockedBranchId), List.of(stockedBranchId));
        for (UUID branchId : List.of(quotedBranchId, stockedBranchId)) {
            when(catalogApi.getSellableProductSnapshotForBranchOrThrow(branchId, productId))
                    .thenReturn(new ProductSnapshotForBranch(
                            productId, UUID.randomUUID(), branchId, "SKU-01", "Bouquet", "Description",
                            null, "BOUQUET", new BigDecimal("500000.00"), "VND", true));
        }

        OrderQuoteDto quote = orderService.quoteOrder(null, "DELIVERY", null, 10.775, 106.7, items);
        OrderQuoteDto reallocatedQuote = orderService.quoteOrder(null, "DELIVERY", null, 10.775, 106.7, items);
        assertThat(quote.processingBranchId()).isEqualTo(quotedBranchId);
        assertThat(reallocatedQuote.processingBranchId()).isEqualTo(stockedBranchId);
        assertThat(reallocatedQuote.totalAmount()).isEqualTo(quote.totalAmount());

        assertThatThrownBy(() -> orderService.placeOrder(
                        customerId, "DELIVERY", null, "COD", "Fixture Recipient", "0900000000",
                        "10 Test St", "District 1", "Test City", 10.775, 106.7, null, null,
                        quote.totalAmount(), quote.processingBranchId(), items))
                .isInstanceOfSatisfying(FlowerChainException.class, problem -> {
                    assertThat(problem.getStatus().value()).isEqualTo(409);
                    assertThat(problem.getErrorCode()).isEqualTo("ORDER_BRANCH_MISMATCH");
                });
        org.mockito.Mockito.verifyNoInteractions(orderRepo, lineRepo, historyRepo, auditApi, publisher);
        verify(inventoryApi, never()).reserveStockForOrder(any(), any(), any(), any(), any(), any());
    }

    @Test
    void test018_interBranchStockTransferDeductsSourceAddsTargetAndWritesPairedAuditMovements() {
        BranchInventoryRepository invRepo = mock(BranchInventoryRepository.class);
        InventoryMovementRepository movRepo = mock(InventoryMovementRepository.class);
        GoodsReceiptRepository grRepo = mock(GoodsReceiptRepository.class);
        GoodsReceiptLineRepository grLineRepo = mock(GoodsReceiptLineRepository.class);
        StockAdjustmentRepository adjRepo = mock(StockAdjustmentRepository.class);
        StockTransferRepository trfRepo = mock(StockTransferRepository.class);
        StockTransferLineRepository trfLineRepo = mock(StockTransferLineRepository.class);
        BranchApi branchApi = mock(BranchApi.class);
        CatalogApi catalogApi = mock(CatalogApi.class);

        InventoryService inventoryService = new InventoryService(
                invRepo,
                movRepo,
                grRepo,
                grLineRepo,
                adjRepo,
                trfRepo,
                trfLineRepo,
                branchApi,
                catalogApi,
                FIXED_CLOCK);

        UUID branchA = UUID.randomUUID();
        UUID branchB = UUID.randomUUID();
        UUID productId = UUID.randomUUID();
        UUID staffA = UUID.randomUUID();
        UUID staffB = UUID.randomUUID();

        BranchInventoryEntity invA = new BranchInventoryEntity(
                UUID.randomUUID(), branchA, productId, 10, 0, Instant.now(FIXED_CLOCK));
        BranchInventoryEntity invB = new BranchInventoryEntity(
                UUID.randomUUID(), branchB, productId, 2, 0, Instant.now(FIXED_CLOCK));

        when(invRepo.findByBranchIdAndProductIdForUpdate(branchA, productId)).thenReturn(Optional.of(invA));
        when(invRepo.findByBranchIdAndProductIdForUpdate(branchB, productId)).thenReturn(Optional.of(invB));
        when(invRepo.save(any(BranchInventoryEntity.class))).thenAnswer(i -> i.getArgument(0));
        when(trfRepo.save(any(StockTransferEntity.class))).thenAnswer(i -> i.getArgument(0));
        when(trfLineRepo.save(any(StockTransferLineEntity.class))).thenAnswer(i -> i.getArgument(0));

        // Create transfer request for 4 units from A -> B
        var created = inventoryService.createStockTransfer(
                branchA,
                branchB,
                "Replenish roses",
                List.of(new InventoryService.StockTransferLineInput(productId, 4, null)),
                staffA);

        StockTransferEntity transferEntity = new StockTransferEntity(
                created.id(),
                created.transferNumber(),
                branchA,
                branchB,
                "REQUESTED",
                staffA,
                "Replenish roses",
                Instant.now(FIXED_CLOCK));
        StockTransferLineEntity lineEntity = new StockTransferLineEntity(
                UUID.randomUUID(), created.id(), productId, 4, Instant.now(FIXED_CLOCK));

        when(trfRepo.findSourceBranchId(created.id())).thenReturn(Optional.of(branchA));
        when(trfRepo.findTargetBranchId(created.id())).thenReturn(Optional.of(branchB));
        when(trfRepo.findByIdForUpdate(created.id())).thenReturn(Optional.of(transferEntity));

        assertThatThrownBy(() -> inventoryService.dispatchStockTransfer(
                        created.id(), null, List.of(), staffB, false, Set.of(branchB)))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("BRANCH_ACCESS_DENIED"));
        assertThatThrownBy(() -> inventoryService.receiveStockTransfer(
                        created.id(), null, List.of(), staffA, false, Set.of(branchA)))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("BRANCH_ACCESS_DENIED"));
        verify(trfRepo, times(0)).findByIdForUpdate(created.id());
        when(trfLineRepo.findByStockTransferId(created.id())).thenReturn(List.of(lineEntity));

        // Attempt to dispatch 15 units (exceeding A's stock of 10) -> rejected with 409
        assertThatThrownBy(() -> inventoryService.dispatchStockTransfer(
                        created.id(),
                        "Too many",
                        List.of(new InventoryService.StockTransferLineInput(productId, 15, null)),
                        staffA,
                        false,
                        Set.of(branchA)))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("INVENTORY_INSUFFICIENT_STOCK"));

        // Dispatch 4 units from Branch A
        var dispatched = inventoryService.dispatchStockTransfer(
                created.id(),
                "Dispatched 4",
                List.of(new InventoryService.StockTransferLineInput(productId, 4, null)),
                staffA,
                false,
                Set.of(branchA));
        assertThat(dispatched.status()).isEqualTo("IN_TRANSIT");
        assertThat(invA.getAvailableStock()).isEqualTo(6);

        // Receive 4 units at Branch B
        var received = inventoryService.receiveStockTransfer(
                created.id(),
                "Received 4",
                List.of(new InventoryService.StockTransferLineInput(productId, 4, null)),
                staffB,
                false,
                Set.of(branchB));
        assertThat(received.status()).isEqualTo("COMPLETED");
        assertThat(invB.getAvailableStock()).isEqualTo(6);

        // Verify paired -4 TRANSFER_OUT and +4 TRANSFER_IN audit movements (REQ-008, REQ-015)
        ArgumentCaptor<InventoryMovementEntity> movCaptor =
                ArgumentCaptor.forClass(InventoryMovementEntity.class);
        verify(movRepo, times(2)).save(movCaptor.capture());
        List<InventoryMovementEntity> movements = movCaptor.getAllValues();
        assertThat(movements.get(0).getReasonCode()).isEqualTo("TRANSFER_OUT");
        assertThat(movements.get(0).getQuantityDelta()).isEqualTo(-4);
        assertThat(movements.get(0).getBranchId()).isEqualTo(branchA);

        assertThat(movements.get(1).getReasonCode()).isEqualTo("TRANSFER_IN");
        assertThat(movements.get(1).getQuantityDelta()).isEqualTo(4);
        assertThat(movements.get(1).getBranchId()).isEqualTo(branchB);
    }
}
