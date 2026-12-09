package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;

import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.branch.application.BranchService;
import com.flowerchain.catalog.application.CatalogService;
import com.flowerchain.catalog.application.CatalogService.AdminProductDto;
import com.flowerchain.customer.application.CustomerService;
import com.flowerchain.customer.application.CustomerService.CustomerAuthResult;
import com.flowerchain.identity.application.IdentityService;
import com.flowerchain.inventory.application.InventoryService;
import com.flowerchain.inventory.application.InventoryService.GoodsReceiptLineInput;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.application.OrderService.OrderItemInputDto;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * TEST-046 (PostgreSQL part): every path that changes an order takes the order's row lock, so two changes run one
 * after the other and the second sees what the first committed (BUG-012). A separate class from
 * {@link FlowerChainPostgreSqlIT}, with its own small fixture.
 */
// The second test pays through the shared-secret test route, which is closed unless this flag is set (TASK-044).
@SpringBootTest(properties = "flowerchain.payment.sandbox-webhook-enabled=true")
@Testcontainers(disabledWithoutDocker = true)
class OrderRowLockPostgreSqlIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    // Made at run time: no webhook secret is written in the repository (BUG-022).
    private static final String WEBHOOK_SECRET = randomHex();

    @DynamicPropertySource
    static void webhookSecret(DynamicPropertyRegistry registry) {
        registry.add("flowerchain.payment.webhook-secret", () -> WEBHOOK_SECRET);
    }

    @Autowired
    private BranchService branchService;

    @Autowired
    private CatalogService catalogService;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private IdentityService identityService;

    @Autowired
    private CustomerService customerService;

    @Autowired
    private OrderService orderService;

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private BranchDto branch;
    private AdminProductDto product;
    private UUID staffId;
    private CustomerAuthResult customer;

    private static String randomHex() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    @BeforeEach
    void setUpFixture() {
        String suffix = UUID.randomUUID().toString().substring(0, 6);
        branch = branchService.createBranch("LOCK-" + suffix, "Lock Branch " + suffix, "10 Nguyen Hue", "District 1",
                "HCMC", "0901000046", new BigDecimal("10.775000"), new BigDecimal("106.700000"),
                new BigDecimal("15.00"), "08:00-21:00", "ACTIVE");
        identityService.createStaff("ho-lock-" + suffix + "@flowerchain.vn", "Secret123!", "Head Office Admin",
                "0909000046", Set.of("HEAD_OFFICE_ADMIN"), Set.of(), null);
        staffId = identityService.login("ho-lock-" + suffix + "@flowerchain.vn", "Secret123!").staff().id();
        customer = customerService.register(
                "cust-lock-" + suffix + "@example.com", "Secret123!", "Nguyen Lan", "0911000046");
        var category = catalogService.createCategory("lock-" + suffix, "Bouquets", "Fresh bouquets", 1);
        product = catalogService.createProduct(category.id(), "SKU-LOCK-" + suffix, "Red Rose Bouquet",
                "12 red roses", null, "BOUQUET", "ACTIVE", null, null);
        catalogService.upsertBranchPrice(branch.id(), product.id(), new BigDecimal("500000.00"), true, staffId);
        inventoryService.recordGoodsReceipt(branch.id(), "Da Lat Farm", null, null,
                List.of(new GoodsReceiptLineInput(product.id(), 5)), staffId);
    }

    private OrderDetailDto placeUnpaidOrder() {
        return orderService.placeOrder(customer.customer().id(), "PICKUP", branch.id(), "ONLINE_GATEWAY",
                "Nguyen Lan", "0911000046", null, null, null, null, null, null, null, "500000.00",
                List.of(new OrderItemInputDto(product.id(), 1)));
    }

    /** Waits until {@code sessions} sessions of this database wait for a lock: the changes have reached the lock. */
    private void awaitSessionsWaitingForALock(int sessions) throws InterruptedException {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(15);
        while (System.nanoTime() < deadline) {
            Integer waiting = jdbc.queryForObject("SELECT count(*) FROM pg_stat_activity"
                    + " WHERE datname = current_database() AND wait_event_type = 'Lock'", Integer.class);
            if (waiting != null && waiting >= sessions) {
                return;
            }
            Thread.sleep(20);
        }
        throw new AssertionError(sessions + " sessions did not start waiting for a lock within 15 seconds");
    }

    /** Holds the order's row lock in its own transaction until {@code release} is counted down; runs {@code then} last. */
    private Future<?> holdOrderLock(ExecutorService pool, UUID orderId, CountDownLatch locked, CountDownLatch release,
            String then) {
        return pool.submit(() -> new TransactionTemplate(transactionManager).executeWithoutResult(s -> {
            jdbc.queryForObject("SELECT status FROM orders WHERE id = ? FOR UPDATE", String.class, orderId);
            locked.countDown();
            try {
                if (!release.await(30, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("Not released");
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(e);
            }
            if (then != null) {
                jdbc.update(then, orderId);
            }
        }));
    }

    /**
     * A payment is committed while the staff cancel runs. The cancel waits for the lock, then sees the order PAID and
     * CONFIRMED, and keeps PAID. Before the fix the cancel read UNPAID first and wrote it back over the payment.
     */
    @Test
    void test046_aStaffCancelWaitsForTheOrderLockAndKeepsAPaymentCommittedMeanwhile() throws Exception {
        OrderDetailDto order = placeUnpaidOrder();
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch locked = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        try {
            // Like the webhook: lock the order, then mark it paid and confirmed, and commit.
            Future<?> payment = holdOrderLock(pool, order.id(), locked, release,
                    "UPDATE orders SET status = 'CONFIRMED', payment_status = 'PAID' WHERE id = ?");
            assertThat(locked.await(15, TimeUnit.SECONDS)).isTrue();

            Future<String> cancel = pool.submit(() -> {
                try {
                    return orderService.transitionOrderStatusByStaff(
                            order.id(), "CANCELLED", "Khách gọi hủy", staffId, true, Set.of()).status();
                } catch (FlowerChainException refused) {
                    return refused.getErrorCode();
                }
            });
            awaitSessionsWaitingForALock(1);
            release.countDown();
            payment.get(30, TimeUnit.SECONDS);
            assertThat(cancel.get(30, TimeUnit.SECONDS)).isEqualTo("CANCELLED");
        } finally {
            pool.shutdownNow();
        }

        assertThat(jdbc.queryForObject("SELECT payment_status FROM orders WHERE id = ?", String.class, order.id()))
                .isEqualTo("PAID");
        assertThat(jdbc.queryForList("SELECT from_status FROM order_status_history WHERE order_id = ?"
                + " AND to_status = 'CANCELLED'", String.class, order.id())).containsExactly("CONFIRMED");
    }

    /**
     * Two refunds of 300,000 on a payment of 500,000 are held at the order lock and then let go together. The lock
     * makes them run in turn, so only one is made. Before the fix both read no earlier refund and both were made.
     */
    @Test
    void test046_twoRefundsStartedTogetherNeverRefundMoreThanWasPaid() throws Exception {
        OrderDetailDto order = placeUnpaidOrder();
        String body = """
                {"eventId": "evt_046_%s", "transactionId": "txn_046_%s", "orderId": "%s", "status": "CAPTURED",
                 "amount": "500000.00", "currencyCode": "VND", "occurredAt": "2026-12-04T09:00:00Z"}
                """.formatted(order.id(), order.id(), order.id());
        assertThat(paymentService.processWebhook("sandbox-hmac", paymentService.computeHmacSignature(body), body)
                .outcome()).isEqualTo("PROCESSED");
        UUID paymentId = jdbc.queryForObject("SELECT id FROM payments WHERE order_id = ?", UUID.class, order.id());

        ExecutorService pool = Executors.newFixedThreadPool(3);
        CountDownLatch locked = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        Callable<String> refund = () -> {
            try {
                paymentService.createRefund(paymentId, "300000.00", "Khách đổi ý", null, staffId, true, Set.of());
                return "REFUNDED";
            } catch (FlowerChainException refused) {
                return refused.getErrorCode();
            }
        };
        try {
            Future<?> holder = holdOrderLock(pool, order.id(), locked, release, null);
            assertThat(locked.await(15, TimeUnit.SECONDS)).isTrue();
            Future<String> first = pool.submit(refund);
            Future<String> second = pool.submit(refund);
            awaitSessionsWaitingForALock(2);
            release.countDown();
            holder.get(30, TimeUnit.SECONDS);
            assertThat(List.of(first.get(30, TimeUnit.SECONDS), second.get(30, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder("REFUNDED", "DUPLICATE_RESOURCE");
        } finally {
            pool.shutdownNow();
        }

        assertThat(jdbc.queryForObject("SELECT sum(refund_amount) FROM payment_refunds WHERE payment_id = ?",
                BigDecimal.class, paymentId)).isEqualByComparingTo("300000.00");
        assertThat(jdbc.queryForObject("SELECT payment_status FROM orders WHERE id = ?", String.class, order.id()))
                .isEqualTo("PARTIALLY_REFUNDED");
    }
}
