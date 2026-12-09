package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.branch.application.BranchService;
import com.flowerchain.catalog.application.CatalogService;
import com.flowerchain.catalog.application.CatalogService.AdminProductDto;
import com.flowerchain.catalog.application.CatalogService.CategoryDto;
import com.flowerchain.customer.application.CustomerService;
import com.flowerchain.customer.application.CustomerService.CustomerAuthResult;
import com.flowerchain.identity.application.IdentityService;
import com.flowerchain.identity.application.IdentityService.StaffAuthResult;
import com.flowerchain.inventory.api.InventoryApi.InventoryMovementDto;
import com.flowerchain.inventory.application.InventoryService;
import com.flowerchain.inventory.application.InventoryService.GoodsReceiptLineInput;
import com.flowerchain.inventory.application.InventoryService.StockTransferLineInput;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.application.OrderService.OrderItemInputDto;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService.CheckoutSessionDto;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {
    "flowerchain.payment.sandbox-webhook-enabled=true",
    "flowerchain.payment.vnpay-tmn-code=" + FlowerChainPostgreSqlIT.VNPAY_TMN,
    "flowerchain.payment.vnpay-hash-secret=" + FlowerChainPostgreSqlIT.VNPAY_SECRET,
    "flowerchain.payment.vnpay-pay-url=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
    "flowerchain.payment.payos-checksum-key=" + FlowerChainPostgreSqlIT.PAYOS_CHECKSUM_KEY
})
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
class FlowerChainPostgreSqlIT {

    static final String VNPAY_TMN = "ITTMN001";
    static final String VNPAY_SECRET = "it-only-vnpay-hash-secret";
    static final String PAYOS_CHECKSUM_KEY = "it-only-payos-checksum-key";

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    // The backend has no default webhook secret (BUG-022). Each run makes its own, so none is written here.
    private static final String WEBHOOK_SECRET = TestSecrets.randomWebhookSecret();

    @DynamicPropertySource
    static void webhookSecret(DynamicPropertyRegistry registry) {
        registry.add("flowerchain.payment.webhook-secret", () -> WEBHOOK_SECRET);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private BranchService branchService;

    @Autowired
    private IdentityService identityService;

    @Autowired
    private CustomerService customerService;

    @Autowired
    private CatalogService catalogService;

    @Autowired
    private InventoryService inventoryService;

    @Autowired
    private OrderService orderService;

    @Autowired
    private PaymentService paymentService;

    @Autowired
    private PaymentCheckoutGatewayService checkoutGatewayService;

    private BranchDto branchA;
    private BranchDto branchB;
    private CategoryDto category;
    private AdminProductDto product;
    private StaffAuthResult headOfficeAuth;
    private StaffAuthResult branchAManagerAuth;
    private CustomerAuthResult customerAAuth;
    private CustomerAuthResult customerBAuth;

    @BeforeEach
    void setUpBaseFixture() {
        String suffix = UUID.randomUUID().toString().substring(0, 6);

        branchA = branchService.createBranch(
                "BR-A-" + suffix,
                "Branch A District 1",
                "10 Nguyen Hue",
                "District 1",
                "HCMC",
                "0901000001",
                new BigDecimal("10.775000"),
                new BigDecimal("106.700000"),
                new BigDecimal("15.00"),
                "08:00-21:00",
                "ACTIVE");

        branchB = branchService.createBranch(
                "BR-B-" + suffix,
                "Branch B District 3",
                "200 Vo Van Tan",
                "District 3",
                "HCMC",
                "0901000002",
                new BigDecimal("10.785000"),
                new BigDecimal("106.690000"),
                new BigDecimal("15.00"),
                "08:00-21:00",
                "ACTIVE");

        identityService.createStaff(
                "ho-" + suffix + "@flowerchain.vn",
                "Secret123!",
                "Head Office Admin",
                "0909000001",
                Set.of("HEAD_OFFICE_ADMIN"),
                Set.of(),
                null);
        headOfficeAuth = identityService.login("ho-" + suffix + "@flowerchain.vn", "Secret123!");

        identityService.createStaff(
                "mgr-a-" + suffix + "@flowerchain.vn",
                "Secret123!",
                "Branch A Manager",
                "0909000002",
                Set.of("BRANCH_MANAGER"),
                Set.of(branchA.id()),
                headOfficeAuth.staff().id());
        branchAManagerAuth = identityService.login("mgr-a-" + suffix + "@flowerchain.vn", "Secret123!");

        customerAAuth = customerService.register(
                "cust-a-" + suffix + "@example.com", "Secret123!", "Nguyen Lan", "0911000001");
        customerBAuth = customerService.register(
                "cust-b-" + suffix + "@example.com", "Secret123!", "Tran Minh", "0911000002");

        category = catalogService.createCategory("bouquets-" + suffix, "Bouquets", "Fresh bouquets", 1);
        product = catalogService.createProduct(
                category.id(),
                "SKU-ROSE-" + suffix,
                "Red Rose Luxury Bouquet",
                "12 Ecuadorian red roses",
                null,
                "BOUQUET",
                "ACTIVE",
                null,
                null);

        catalogService.upsertBranchPrice(
                branchA.id(), product.id(), new BigDecimal("500000.00"), true, headOfficeAuth.staff().id());
        catalogService.upsertBranchPrice(
                branchB.id(), product.id(), new BigDecimal("550000.00"), true, headOfficeAuth.staff().id());
    }

    // One method per TEST case; each asserts every part of its scenario in TEST_CASES.md (TASK-023,
    // test strategy P1/A3).

    @Test
    void test001_inactiveBranchLeavesTheDirectoryAndRejectsNewOrders() throws Exception {
        assertThat(storefrontBranches()).contains(branchA.id().toString(), branchB.id().toString());
        receive(branchB.id(), 1);

        setStatus(branchB, "INACTIVE");

        assertThat(storefrontBranches()).contains(branchA.id().toString()).doesNotContain(branchB.id().toString());
        assertThatThrownBy(() -> placePickupOrder(customerAAuth, branchB.id(), "PAY_AT_PICKUP", 1, "550000.00"))
                .isInstanceOfSatisfying(FlowerChainException.class,
                        ex -> assertThat(ex.getErrorCode()).isEqualTo("BRANCH_INACTIVE"));
        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isEqualTo(1);
    }

    @Test
    void test002_inventoryRowsMustBelongToAnExistingBranch() {
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT is_nullable FROM information_schema.columns"
                                + " WHERE table_name = 'branch_inventories' AND column_name = 'branch_id'",
                        String.class))
                .isEqualTo("NO");
        assertThatThrownBy(() -> jdbcTemplate.update(
                        "INSERT INTO branch_inventories (id, branch_id, product_id) VALUES (?, NULL, ?)",
                        UUID.randomUUID(), product.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbcTemplate.update(
                        "INSERT INTO branch_inventories (id, branch_id, product_id) VALUES (?, ?, ?)",
                        UUID.randomUUID(), UUID.randomUUID(), product.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM branch_inventories bi"
                                + " WHERE NOT EXISTS (SELECT 1 FROM branches b WHERE b.id = bi.branch_id)",
                        Long.class))
                .isZero();
    }

    @Test
    void test003_branchStaffCannotCreateCentralCatalogProducts() throws Exception {
        mockMvc.perform(post("/api/v1/admin/products")
                        .header("Authorization", "Bearer " + branchAManagerAuth.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoryId": "%s",
                                  "sku": "FORBIDDEN-SKU",
                                  "name": "Unauthorized Product",
                                  "unitLabel": "BOUQUET",
                                  "status": "ACTIVE"
                                }
                                """.formatted(category.id())))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errorCode").value("AUTH_FORBIDDEN_ROLE"));
        mockMvc.perform(put("/api/v1/admin/products/" + product.id())
                        .header("Authorization", "Bearer " + branchAManagerAuth.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\": \"Edited By Branch\", \"status\": \"ACTIVE\"}"))
                .andExpect(status().is4xxClientError());

        assertThat(jdbcTemplate.queryForObject("SELECT name FROM products WHERE id = ?", String.class, product.id()))
                .isEqualTo("Red Rose Luxury Bouquet");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM products WHERE sku = 'FORBIDDEN-SKU'", Long.class))
                .isZero();
    }

    @Test
    void test004_changingOneBranchPriceLeavesOtherBranchesUnchanged() {
        catalogService.upsertBranchPrice(
                branchA.id(), product.id(), new BigDecimal("480000.00"), true, headOfficeAuth.staff().id());

        assertThat(branchPrice(branchA.id())).isEqualByComparingTo("480000.00");
        assertThat(branchPrice(branchB.id())).isEqualByComparingTo("550000.00");
    }

    @Test
    void test005_priceChangeWritesAPriceAuditEntry() {
        UUID actor = headOfficeAuth.staff().id();
        catalogService.upsertBranchPrice(branchA.id(), product.id(), new BigDecimal("480000.00"), true, actor);

        UUID priceRowId = jdbcTemplate.queryForObject(
                "SELECT id FROM branch_product_prices WHERE branch_id = ? AND product_id = ?",
                UUID.class, branchA.id(), product.id());

        List<Map<String, Object>> entries = jdbcTemplate.queryForList(
                "SELECT actor_id, actor_type, target_entity_type, target_entity_id, old_values, new_values, created_at"
                        + " FROM audit_logs"
                        + " WHERE category = 'PRICE_CHANGE' AND branch_id = ? AND new_values LIKE '%480000.00%'",
                branchA.id());
        assertThat(entries).hasSize(1);
        Map<String, Object> entry = entries.get(0);
        assertThat(entry.get("actor_id")).isEqualTo(actor);
        assertThat(entry.get("actor_type")).isEqualTo("STAFF");
        assertThat(entry.get("target_entity_type")).isEqualTo("BRANCH_PRODUCT_PRICE");
        assertThat(entry.get("target_entity_id")).as("the branch price row of this product").isEqualTo(priceRowId);
        assertThat(entry.get("created_at")).isNotNull();
        assertThat((String) entry.get("old_values")).contains("500000.00");
    }

    @Test
    void test006_everyOrderHasAnExistingProcessingBranch() {
        receive(branchA.id(), 1);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "PAY_AT_PICKUP", 1, "500000.00");

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT processing_branch_id FROM orders WHERE id = ?", UUID.class, order.id()))
                .isEqualTo(branchA.id());
        assertThatThrownBy(() -> jdbcTemplate.update(
                        "UPDATE orders SET processing_branch_id = NULL WHERE id = ?", order.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbcTemplate.update(
                        "UPDATE orders SET processing_branch_id = ? WHERE id = ?", UUID.randomUUID(), order.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void test007_orderKeepsNameSkuAndPriceSnapshotsAfterCatalogChanges() {
        receive(branchA.id(), 5);
        OrderDetailDto placed = placePickupOrder(customerAAuth, branchA.id(), "PAY_AT_PICKUP", 2, "1000000.00");

        catalogService.updateProductDetails(product.id(), "Renamed Rose Bouquet", "Updated desc", "ACTIVE");
        jdbcTemplate.update("UPDATE products SET sku = ? WHERE id = ?", product.sku() + "-NEW", product.id());
        catalogService.upsertBranchPrice(
                branchA.id(), product.id(), new BigDecimal("750000.00"), true, headOfficeAuth.staff().id());

        OrderDetailDto loaded = orderService.getCustomerOrderOrThrow404(customerAAuth.customer().id(), placed.id());
        assertThat(loaded.lines()).hasSize(1);
        assertThat(loaded.lines().get(0).productNameSnapshot()).isEqualTo("Red Rose Luxury Bouquet");
        assertThat(loaded.lines().get(0).skuSnapshot()).isEqualTo(product.sku());
        assertThat(loaded.lines().get(0).unitPriceSnapshot()).isEqualTo("500000.00");
        assertThat(loaded.lines().get(0).lineTotalSnapshot()).isEqualTo("1000000.00");
        assertThat(loaded.totalAmount()).isEqualTo("1000000.00");
    }

    @Test
    void test008_concurrentOrdersForTheLastUnitNeverMakeStockNegative() throws Exception {
        receive(branchA.id(), 1);
        int threads = 10;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successes = new AtomicInteger();
        AtomicInteger failures = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();
        try {
            for (int i = 0; i < threads; i++) {
                futures.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();
                    try {
                        placePickupOrder(customerAAuth, branchA.id(), "PAY_AT_PICKUP", 1, "500000.00");
                        successes.incrementAndGet();
                    } catch (Exception ex) {
                        failures.incrementAndGet();
                    }
                    return null;
                }));
            }
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            for (Future<?> future : futures) {
                future.get(30, TimeUnit.SECONDS);
            }
        } finally {
            pool.shutdownNow();
        }

        assertThat(successes.get()).isEqualTo(1);
        assertThat(failures.get()).isEqualTo(9);
        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isZero();
    }

    @Test
    void test009_databaseRejectsNegativeAvailableStock() {
        receive(branchA.id(), 1);

        assertThatThrownBy(() -> jdbcTemplate.update(
                        "UPDATE branch_inventories SET available_stock = -1 WHERE branch_id = ? AND product_id = ?",
                        branchA.id(), product.id()))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("chk_branch_inventories_available_non_negative");
    }

    @Test
    void test010_everyStockChangeWritesACompleteAuditRow() {
        UUID manager = branchAManagerAuth.staff().id();
        UUID actor = headOfficeAuth.staff().id();
        inventoryService.recordGoodsReceipt(
                branchA.id(), "Da Lat Farm", "PO-200", "Receipt +10",
                List.of(new GoodsReceiptLineInput(product.id(), 10)), manager);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "PAY_AT_PICKUP", 2, "1000000.00");
        orderService.cancelCustomerOrder(customerAAuth.customer().id(), order.id(), "Changed my mind");
        inventoryService.recordStockAdjustment(branchA.id(), product.id(), "SPOILAGE", -1, "1 wilted bouquet", manager);
        var lines = List.of(new StockTransferLineInput(product.id(), 3, null));
        UUID transferId = inventoryService.createStockTransfer(branchA.id(), branchB.id(), null, lines, actor).id();
        inventoryService.dispatchStockTransfer(transferId, null, lines, actor, true, Set.of());
        inventoryService.receiveStockTransfer(transferId, null, lines, actor, true, Set.of());

        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(6);
        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isEqualTo(3);

        List<InventoryMovementDto> movementsA = movements(branchA.id());
        List<InventoryMovementDto> movementsB = movements(branchB.id());
        assertThat(movementsA)
                .extracting(InventoryMovementDto::reasonCode, InventoryMovementDto::quantityDelta)
                .containsExactlyInAnyOrder(
                        org.assertj.core.groups.Tuple.tuple("GOODS_RECEIPT", 10),
                        org.assertj.core.groups.Tuple.tuple("ORDER_RESERVED", -2),
                        org.assertj.core.groups.Tuple.tuple("ORDER_RELEASED", 2),
                        org.assertj.core.groups.Tuple.tuple("SPOILAGE", -1),
                        org.assertj.core.groups.Tuple.tuple("TRANSFER_OUT", -3));
        assertThat(movementsB)
                .extracting(InventoryMovementDto::reasonCode, InventoryMovementDto::quantityDelta)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("TRANSFER_IN", 3));
        List<InventoryMovementDto> all = new ArrayList<>(movementsA);
        all.addAll(movementsB);
        assertThat(all).allSatisfy(movement -> {
            assertThat(movement.actorId()).as("actor of %s", movement.reasonCode()).isNotNull();
            assertThat(movement.actorType()).as("actor type of %s", movement.reasonCode()).isNotBlank();
            assertThat(movement.createdAt()).as("time of %s", movement.reasonCode()).isNotNull();
            assertThat(movement.sourceDocumentType()).as("source type of %s", movement.reasonCode()).isNotBlank();
            assertThat(movement.sourceDocumentId()).as("source document of %s", movement.reasonCode()).isNotNull();
            assertThat(movement.productId()).isEqualTo(product.id());
        });
        assertThat(movementsA).filteredOn(m -> m.reasonCode().startsWith("ORDER_"))
                .extracting(InventoryMovementDto::sourceDocumentId).containsOnly(order.id());
        assertThat(all).filteredOn(m -> m.reasonCode().startsWith("TRANSFER_"))
                .extracting(InventoryMovementDto::sourceDocumentId).containsOnly(transferId);
        assertThat(movementsA).filteredOn(m -> m.reasonCode().equals("SPOILAGE"))
                .singleElement().satisfies(m -> {
                    assertThat(m.actorId()).isEqualTo(manager);
                    assertThat(m.note()).isEqualTo("1 wilted bouquet");
                });
    }

    @Test
    void test011_forgedOrMissingWebhookSignatureLeavesTheOrderUnpaid() throws Exception {
        receive(branchA.id(), 2);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "ONLINE_GATEWAY", 2, "1000000.00");
        String payload = webhookPayload("evt_forged_" + order.id(), "txn_forged_" + order.id(), order.id());

        postWebhook("sha256=deadbeef", payload)
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errorCode").value("WEBHOOK_SIGNATURE_INVALID"));
        postWebhook(null, payload)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("WEBHOOK_SIGNATURE_INVALID"));

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT payment_status FROM orders WHERE id = ?", String.class, order.id()))
                .isEqualTo("UNPAID");
        assertThat(countFor("payments", order.id())).isZero();
        assertThat(countFor("payment_webhook_events", order.id())).isZero();
    }

    @Test
    void test012_duplicateWebhookIsRecordedOnceAndBlockedByTheUniqueConstraint() throws Exception {
        receive(branchA.id(), 2);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "ONLINE_GATEWAY", 2, "1000000.00");
        String eventId = "evt_seq_" + order.id();
        String payload = webhookPayload(eventId, "txn_seq_" + order.id(), order.id());
        String signature = paymentService.computeHmacSignature(payload);

        postWebhook(signature, payload).andExpect(status().isOk()).andExpect(jsonPath("$.outcome").value("PROCESSED"));
        postWebhook(signature, payload)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("ALREADY_PROCESSED_IDEMPOTENT"));

        assertThat(countFor("payments", order.id())).isEqualTo(1);
        assertThat(countFor("payment_webhook_events", order.id())).isEqualTo(1);
        assertPaidExactlyOnce(order.id());
        assertThatThrownBy(() -> jdbcTemplate.update(
                        "INSERT INTO payment_webhook_events"
                                + " (id, provider, provider_event_id, signature_verified, processing_outcome)"
                                + " VALUES (?, 'sandbox-hmac', ?, true, 'PROCESSED')",
                        UUID.randomUUID(), eventId))
                .isInstanceOf(DataIntegrityViolationException.class)
                .hasMessageContaining("uq_payment_webhook_provider_event_id");
    }

    @Test
    void test012_concurrentDuplicateWebhooksAreProcessedOnceAndAllAcknowledged() throws Exception {
        receive(branchA.id(), 2);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "ONLINE_GATEWAY", 2, "1000000.00");
        String payload = webhookPayload("evt_conc_" + order.id(), "txn_conc_" + order.id(), order.id());
        String signature = paymentService.computeHmacSignature(payload);

        int deliveries = 6;
        ExecutorService pool = Executors.newFixedThreadPool(deliveries);
        CountDownLatch ready = new CountDownLatch(deliveries);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<String>> results = new ArrayList<>();
        try {
            for (int i = 0; i < deliveries; i++) {
                results.add(pool.submit(() -> {
                    ready.countDown();
                    start.await();
                    var response = postWebhook(signature, payload).andReturn().getResponse();
                    return response.getStatus() + " " + response.getContentAsString();
                }));
            }
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            List<String> outcomes = new ArrayList<>();
            for (Future<String> result : results) {
                outcomes.add(result.get(30, TimeUnit.SECONDS));
            }
            assertThat(outcomes).as("every delivery is acknowledged with 200").allMatch(o -> o.startsWith("200 "));
            assertThat(outcomes).filteredOn(o -> o.contains("\"PROCESSED\"")).hasSize(1);
            assertThat(outcomes).filteredOn(o -> o.contains("ALREADY_PROCESSED_IDEMPOTENT")).hasSize(deliveries - 1);
        } finally {
            pool.shutdownNow();
        }

        assertThat(countFor("payments", order.id())).isEqualTo(1);
        assertThat(countFor("payment_webhook_events", order.id())).isEqualTo(1);
        assertPaidExactlyOnce(order.id());
    }

    @Test
    void test012_bug007_twoConcurrentDifferentCapturesPayTheOrderOnceAndKeepTheOtherForRefund() throws Exception {
        receive(branchA.id(), 2);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "ONLINE_GATEWAY", 2, "1000000.00");
        String payloadA = webhookPayload("evt_bug007_a_" + order.id(), "txn_bug007_a_" + order.id(), order.id());
        String payloadB = webhookPayload("evt_bug007_b_" + order.id(), "txn_bug007_b_" + order.id(), order.id());
        String sigA = paymentService.computeHmacSignature(payloadA);
        String sigB = paymentService.computeHmacSignature(payloadB);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<String> fA = pool.submit(() -> {
                ready.countDown();
                start.await();
                var res = postWebhook(sigA, payloadA).andReturn().getResponse();
                return res.getStatus() + " " + res.getContentAsString();
            });
            Future<String> fB = pool.submit(() -> {
                ready.countDown();
                start.await();
                var res = postWebhook(sigB, payloadB).andReturn().getResponse();
                return res.getStatus() + " " + res.getContentAsString();
            });
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            List<String> outcomes = List.of(fA.get(30, TimeUnit.SECONDS), fB.get(30, TimeUnit.SECONDS));
            assertThat(outcomes).allMatch(o -> o.startsWith("200 "));
            assertThat(outcomes).filteredOn(o -> o.contains("\"PROCESSED\"")).hasSize(1);
            // Security review of TASK-044, finding #3: the losing capture is money taken, kept for a refund.
            assertThat(outcomes).filteredOn(o -> o.contains("\"NEEDS_REFUND\"")).hasSize(1);
        } finally {
            pool.shutdownNow();
        }

        assertThat(countFor("payments", order.id())).isEqualTo(2);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM payments WHERE order_id = ? AND status = 'NEEDS_REFUND'",
                        Long.class, order.id()))
                .isEqualTo(1);
        assertThat(countFor("payment_webhook_events", order.id())).isEqualTo(2);
        assertPaidExactlyOnce(order.id());
    }

    @Test
    void test012_bug008_laterCapturedWebhookForFailedTransactionTransitionsPaymentAndPaysOrder() throws Exception {
        receive(branchA.id(), 2);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "ONLINE_GATEWAY", 2, "1000000.00");
        String txId = "txn_bug008_" + order.id();
        String failedPayload = webhookPayload("evt_bug008_fail_" + order.id(), txId, order.id())
                .replace("\"CAPTURED\"", "\"FAILED\"");
        String capturedPayload = webhookPayload("evt_bug008_cap_" + order.id(), txId, order.id());

        postWebhook(paymentService.computeHmacSignature(failedPayload), failedPayload)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("PROCESSED"));
        assertThat(jdbcTemplate.queryForObject("SELECT payment_status FROM orders WHERE id = ?", String.class, order.id()))
                .isEqualTo("UNPAID");

        postWebhook(paymentService.computeHmacSignature(capturedPayload), capturedPayload)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("PROCESSED"));

        assertThat(countFor("payments", order.id())).isEqualTo(1);
        assertThat(countFor("payment_webhook_events", order.id())).isEqualTo(2);
        assertThat(jdbcTemplate.queryForObject("SELECT status FROM payments WHERE order_id = ?", String.class, order.id()))
                .isEqualTo("CAPTURED");
        assertPaidExactlyOnce(order.id());
    }

    @Test
    void test028_bug005_overflowingGoodsReceiptRollsBackAndLeavesStockUnchanged() {
        receive(branchA.id(), 5);
        long receiptsBefore = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM goods_receipts WHERE branch_id = ?", Long.class, branchA.id());
        long movementsBefore = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM inventory_movements WHERE branch_id = ?", Long.class, branchA.id());

        assertThatThrownBy(() -> receive(branchA.id(), Integer.MAX_VALUE))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("QUANTITY_TOO_LARGE"));

        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(5);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM goods_receipts WHERE branch_id = ?", Long.class, branchA.id()))
                .isEqualTo(receiptsBefore);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM inventory_movements WHERE branch_id = ?", Long.class, branchA.id()))
                .isEqualTo(movementsBefore);
    }

    /** The order became PAID through exactly one status transition and one audit entry. */
    private void assertPaidExactlyOnce(UUID orderId) {
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT payment_status FROM orders WHERE id = ?", String.class, orderId))
                .isEqualTo("PAID");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM order_status_history WHERE order_id = ? AND actor_type = 'WEBHOOK'",
                        Long.class, orderId))
                .as("status transitions made by the webhook")
                .isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM audit_logs WHERE action = 'ORDER_PAID_WEBHOOK' AND target_entity_id = ?",
                        Long.class, orderId))
                .as("ORDER_PAID_WEBHOOK audit entries")
                .isEqualTo(1);
    }

    @Test
    void test013_branchStaffSeeAndOpenOnlyTheirOwnBranchRecords() throws Exception {
        BranchDto branchC = createBranch("C");
        receive(branchA.id(), 1);
        receive(branchB.id(), 2);
        OrderDetailDto orderA = placePickupOrder(customerAAuth, branchA.id(), "PAY_AT_PICKUP", 1, "500000.00");
        OrderDetailDto orderB = placePickupOrder(customerBAuth, branchB.id(), "PAY_AT_PICKUP", 1, "550000.00");
        UUID transferBC = inventoryService.createStockTransfer(branchB.id(), branchC.id(), null,
                List.of(new StockTransferLineInput(product.id(), 1, null)), headOfficeAuth.staff().id()).id();
        String token = "Bearer " + branchAManagerAuth.accessToken();

        String orders = mockMvc.perform(get("/api/v1/admin/orders").header("Authorization", token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(orders).contains(orderA.id().toString()).doesNotContain(orderB.id().toString());
        String transfers = mockMvc.perform(get("/api/v1/admin/stock-transfers").header("Authorization", token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(transfers).doesNotContain(transferBC.toString());

        int stockBBefore = inventoryService.getAvailableStock(branchB.id(), product.id());
        String transferStatusBefore = jdbcTemplate.queryForObject(
                "SELECT status FROM stock_transfers WHERE id = ?", String.class, transferBC);
        int dispatchStatus = mockMvc.perform(post("/api/v1/admin/stock-transfers/" + transferBC + "/dispatch")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"lines\": [{\"productId\": \"%s\", \"dispatchedQuantity\": 1}]}"
                                .formatted(product.id())))
                .andReturn().getResponse().getStatus();
        assertThat(dispatchStatus).as("Branch A staff dispatching a Branch B transfer").isIn(403, 404);
        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isEqualTo(stockBBefore);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT status FROM stock_transfers WHERE id = ?", String.class, transferBC))
                .isEqualTo(transferStatusBefore);

        int orderStatus = mockMvc.perform(get("/api/v1/admin/orders/" + orderB.id()).header("Authorization", token))
                .andReturn().getResponse().getStatus();
        assertThat(orderStatus).isIn(403, 404);
        mockMvc.perform(get("/api/v1/admin/branches/" + branchB.id() + "/inventory").header("Authorization", token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));
        mockMvc.perform(put("/api/v1/admin/branches/" + branchB.id() + "/prices/" + product.id())
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"unitPrice\": \"400000.00\", \"isSellable\": true}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));
        assertThat(branchPrice(branchB.id())).isEqualByComparingTo("550000.00");
    }

    @Test
    void test014_forgedBranchIdInQueryOrBodyIsRejected() throws Exception {
        BranchDto branchC = createBranch("C");
        receive(branchB.id(), 2);
        String token = "Bearer " + branchAManagerAuth.accessToken();

        mockMvc.perform(get("/api/v1/admin/orders").param("branchId", branchB.id().toString())
                        .header("Authorization", token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));
        mockMvc.perform(get("/api/v1/admin/stock-transfers").param("branchId", branchB.id().toString())
                        .header("Authorization", token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));
        mockMvc.perform(post("/api/v1/admin/stock-transfers")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sourceBranchId": "%s",
                                  "targetBranchId": "%s",
                                  "lines": [{"productId": "%s", "requestedQuantity": 1}]
                                }
                                """.formatted(branchB.id(), branchC.id(), product.id())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));
        mockMvc.perform(post("/api/v1/admin/branches/" + branchB.id() + "/goods-receipts")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "supplierName": "Forged Supplier",
                                  "lines": [{"productId": "%s", "receivedQuantity": 5}]
                                }
                                """.formatted(product.id())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));

        // Delivery checkout: the server selects the branch (only Branch B has stock) and refuses a client
        // that confirms another one. It rejects the forged branch rather than silently overriding it.
        performCodCheckout("Bearer " + customerAAuth.accessToken(), "test-014-" + UUID.randomUUID(),
                        codCheckoutBody(branchC.id()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ORDER_BRANCH_MISMATCH"));
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM orders WHERE customer_id = ?", Long.class, customerAAuth.customer().id()))
                .isZero();

        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isEqualTo(2);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM stock_transfers WHERE source_branch_id = ? AND target_branch_id = ?",
                        Long.class, branchB.id(), branchC.id()))
                .isZero();
    }

    @Test
    void test016_deliveryGoesToTheNearestBranchThatHasStock() throws Exception {
        String token = "Bearer " + customerAAuth.accessToken();
        receive(branchA.id(), 1);
        receive(branchB.id(), 1);

        quoteDelivery(token).andExpect(status().isOk())
                .andExpect(jsonPath("$.processingBranchId").value(branchA.id().toString()));

        inventoryService.recordStockAdjustment(
                branchA.id(), product.id(), "SPOILAGE", -1, "Nearest branch sold out", headOfficeAuth.staff().id());

        quoteDelivery(token).andExpect(status().isOk())
                .andExpect(jsonPath("$.processingBranchId").value(branchB.id().toString()));
    }

    @Test
    void test017_deliveryIsRejectedCleanlyWhenNoBranchHasStock() throws Exception {
        String token = "Bearer " + customerAAuth.accessToken();

        quoteDelivery(token)
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errorCode").value("INVENTORY_INSUFFICIENT_STOCK"));
        performCodCheckout(token, "test-017-" + UUID.randomUUID(), codCheckoutBody(branchA.id()))
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM orders WHERE customer_id = ?", Long.class, customerAAuth.customer().id()))
                .isZero();
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM inventory_movements WHERE product_id = ?", Long.class, product.id()))
                .isZero();
    }

    @Test
    void test018_transferMovesStockBetweenBranchesWithPairedAuditRows() {
        UUID actor = headOfficeAuth.staff().id();
        receive(branchA.id(), 10);
        receive(branchB.id(), 2);
        var lines = List.of(new StockTransferLineInput(product.id(), 4, null));
        UUID transferId = inventoryService.createStockTransfer(branchA.id(), branchB.id(), null, lines, actor).id();
        inventoryService.dispatchStockTransfer(transferId, null, lines, actor, true, Set.of());
        inventoryService.receiveStockTransfer(transferId, null, lines, actor, true, Set.of());

        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(6);
        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isEqualTo(6);
        assertThat(movements(branchA.id())).filteredOn(m -> transferId.equals(m.sourceDocumentId()))
                .extracting(InventoryMovementDto::reasonCode, InventoryMovementDto::quantityDelta)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("TRANSFER_OUT", -4));
        assertThat(movements(branchB.id())).filteredOn(m -> transferId.equals(m.sourceDocumentId()))
                .extracting(InventoryMovementDto::reasonCode, InventoryMovementDto::quantityDelta)
                .containsExactly(org.assertj.core.groups.Tuple.tuple("TRANSFER_IN", 4));

        var tooMany = List.of(new StockTransferLineInput(product.id(), 7, null));
        assertThatThrownBy(() -> {
                    UUID id = inventoryService.createStockTransfer(branchA.id(), branchB.id(), null, tooMany, actor).id();
                    inventoryService.dispatchStockTransfer(id, null, tooMany, actor, true, Set.of());
                })
                .isInstanceOf(FlowerChainException.class);
        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(6);
    }

    @Test
    void test020_customerCannotReadAnotherCustomersOrderAndErrorsHideInternals() throws Exception {
        receive(branchA.id(), 1);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "PAY_AT_PICKUP", 1, "500000.00");

        String body = mockMvc.perform(get("/api/v1/storefront/orders/" + order.id())
                        .header("Authorization", "Bearer " + customerBAuth.accessToken()))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.trace").doesNotExist())
                .andExpect(jsonPath("$.exception").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("at com.flowerchain").doesNotContain("Exception");
    }

    private void receive(UUID branchId, int quantity) {
        inventoryService.recordGoodsReceipt(branchId, "Da Lat Farm", null, null,
                List.of(new GoodsReceiptLineInput(product.id(), quantity)), headOfficeAuth.staff().id());
    }

    private OrderDetailDto placePickupOrder(
            CustomerAuthResult customer, UUID branchId, String paymentMethod, int quantity, String total) {
        return orderService.placeOrder(customer.customer().id(), "PICKUP", branchId, paymentMethod, "Nguyen Lan",
                "0911000001", null, null, null, null, null, null, null, total,
                List.of(new OrderItemInputDto(product.id(), quantity)));
    }

    private String storefrontBranches() throws Exception {
        return mockMvc.perform(get("/api/v1/storefront/branches"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
    }

    private void setStatus(BranchDto branch, String newStatus) {
        branchService.updateBranch(branch.id(), branch.code(), branch.name(), branch.streetAddress(), branch.district(),
                branch.city(), branch.phone(), branch.latitude(), branch.longitude(), branch.maxDeliveryRadiusKm(),
                branch.operatingHours(), newStatus);
    }

    private BranchDto createBranch(String label) {
        return branchService.createBranch("BR-" + label + "-" + UUID.randomUUID().toString().substring(0, 6),
                "Branch " + label, "1 Test Street", "District 7", "HCMC", "0901000003",
                new BigDecimal("10.730000"), new BigDecimal("106.720000"), new BigDecimal("15.00"), "08:00-21:00",
                "ACTIVE");
    }

    private BigDecimal branchPrice(UUID branchId) {
        return jdbcTemplate.queryForObject(
                "SELECT unit_price FROM branch_product_prices WHERE branch_id = ? AND product_id = ?",
                BigDecimal.class, branchId, product.id());
    }

    private List<InventoryMovementDto> movements(UUID branchId) {
        return inventoryService.listAllBranchMovements(branchId).stream()
                .filter(m -> product.id().equals(m.productId()))
                .toList();
    }

    private long countFor(String table, UUID orderId) {
        return jdbcTemplate.queryForObject("SELECT count(*) FROM " + table + " WHERE order_id = ?", Long.class, orderId);
    }

    private String webhookPayload(String eventId, String transactionId, UUID orderId) {
        return """
                {
                  "eventId": "%s",
                  "transactionId": "%s",
                  "orderId": "%s",
                  "status": "CAPTURED",
                  "amount": "1000000.00",
                  "currencyCode": "VND",
                  "occurredAt": "2026-11-24T09:30:00Z"
                }
                """.formatted(eventId, transactionId, orderId);
    }

    private ResultActions postWebhook(String signature, String payload) throws Exception {
        var request = post("/api/v1/webhooks/payments/sandbox-hmac")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload);
        if (signature != null) {
            request = request.header("X-Payment-Signature", signature);
        }
        return mockMvc.perform(request);
    }

    private ResultActions quoteDelivery(String token) throws Exception {
        return mockMvc.perform(post("/api/v1/storefront/orders/quote")
                .header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {
                          "fulfilmentType": "DELIVERY",
                          "deliveryLatitude": 10.775,
                          "deliveryLongitude": 106.7,
                          "items": [{"productId": "%s", "quantity": 1}]
                        }
                        """.formatted(product.id())));
    }

    @Test
    void test022_documentNumbersAreAllocatedByPostgreSql() {
        UUID actor = headOfficeAuth.staff().id();
        var receipt = inventoryService.recordGoodsReceipt(
                branchA.id(), "Da Lat Farm", null, null, List.of(new GoodsReceiptLineInput(product.id(), 10)), actor);
        var transfer = inventoryService.createStockTransfer(
                branchA.id(), branchB.id(), null, List.of(new StockTransferLineInput(product.id(), 2, null)), actor);
        var order = orderService.placeOrder(
                customerAAuth.customer().id(), "PICKUP", branchA.id(), "PAY_AT_PICKUP", "Nguyen Lan", "0911000001",
                null, null, null, null, null, null, null, "500000.00", List.of(new OrderItemInputDto(product.id(), 1)));

        long inventoryNumber = jdbcTemplate.queryForObject(
                "SELECT last_value FROM inventory_document_number_seq", Long.class);
        assertThat(receipt.receiptNumber()).isEqualTo("GR-" + (inventoryNumber - 1));
        assertThat(transfer.transferNumber()).isEqualTo("TRF-" + inventoryNumber);
        assertThat(order.orderNumber()).isEqualTo(
                "ORD-" + jdbcTemplate.queryForObject("SELECT last_value FROM order_number_seq", Long.class));
    }

    @Test
    void test025_liveCodCheckoutRequotesAndReplaysWithScopedStaffVisibility() throws Exception {
        UUID actor = headOfficeAuth.staff().id();
        UUID customerId = customerAAuth.customer().id();
        String customerToken = "Bearer " + customerAAuth.accessToken();
        catalogService.upsertBranchPrice(branchB.id(), product.id(), new BigDecimal("500000.00"), true, actor);
        for (UUID branchId : List.of(branchA.id(), branchB.id())) {
            inventoryService.recordGoodsReceipt(
                    branchId, "Fixture Supplier", null, null, List.of(new GoodsReceiptLineInput(product.id(), 1)), actor);
        }

        assertCodDeliveryQuote(customerToken, branchA.id());
        inventoryService.recordStockAdjustment(
                branchA.id(), product.id(), "SPOILAGE", -1, "Fixture stock removed after quote", actor);
        String staleCheckout = codCheckoutBody(branchA.id());
        String checkout = codCheckoutBody(branchB.id());
        String key = "test-025-" + UUID.randomUUID();

        performCodCheckout(customerToken, key, checkout.replace("\"COD\"", "\"ONLINE_GATEWAY\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("COD_DELIVERY_REQUIRED"));
        performCodCheckout(customerToken, key, checkout.replace("\"DELIVERY\"", "\"PICKUP\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("COD_DELIVERY_REQUIRED"));
        performCodCheckout(customerToken, key,
                        checkout.replace("\"confirmedProcessingBranchId\": \"" + branchB.id() + "\",", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("ORDER_BRANCH_CONFIRMATION_REQUIRED"));
        performCodCheckout(customerToken, key, staleCheckout)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ORDER_BRANCH_MISMATCH"));
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM orders WHERE customer_id = ?", Long.class, customerId))
                .isZero();
        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isEqualTo(1);
        assertCodDeliveryQuote(customerToken, branchB.id());

        // Start same-key submissions together when only one unit remains; both must return the same order.
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        Callable<String> submit = () -> {
            ready.countDown();
            assertThat(start.await(10, TimeUnit.SECONDS)).isTrue();
            return performCodCheckout(customerToken, key, checkout)
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.processingBranchId").value(branchB.id().toString()))
                    .andExpect(jsonPath("$.paymentMethod").value("COD"))
                    .andExpect(jsonPath("$.paymentStatus").value("UNPAID"))
                    .andExpect(jsonPath("$.status").value("CONFIRMED"))
                    .andExpect(jsonPath("$.totalAmount").value("535000.00"))
                    .andExpect(jsonPath("$.lines[0].skuSnapshot").value(product.sku()))
                    .andExpect(jsonPath("$.lines[0].unitPriceSnapshot").value("500000.00"))
                    .andReturn().getResponse().getContentAsString();
        };
        try {
            Future<String> first = pool.submit(submit);
            Future<String> second = pool.submit(submit);
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            assertThat(first.get(20, TimeUnit.SECONDS)).isEqualTo(second.get(20, TimeUnit.SECONDS));
        } finally {
            pool.shutdownNow();
        }

        UUID orderId = jdbcTemplate.queryForObject("SELECT id FROM orders WHERE customer_id = ?", UUID.class, customerId);
        assertThat(jdbcTemplate.queryForMap(
                        "SELECT payment_method, payment_status, status, processing_branch_id FROM orders WHERE id = ?", orderId))
                .containsEntry("payment_method", "COD")
                .containsEntry("payment_status", "UNPAID")
                .containsEntry("status", "CONFIRMED")
                .containsEntry("processing_branch_id", branchB.id());
        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isZero();
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM payments WHERE order_id = ?", Long.class, orderId))
                .isZero();
        assertThatThrownBy(() -> jdbcTemplate.update("UPDATE orders SET payment_method = ? WHERE id = ?", "INVALID", orderId))
                .isInstanceOf(DataIntegrityViolationException.class);

        // A completed retry still replays after all stock is gone; mutations to fields outside the old hash conflict.
        performCodCheckout(customerToken, key, checkout)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(orderId.toString()));
        performCodCheckout(customerToken, key, checkout.replace("10 Fixture Street", "11 Fixture Street"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("IDEMPOTENCY_KEY_PAYLOAD_MISMATCH"));
        performCodCheckout(customerToken, key, staleCheckout)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("IDEMPOTENCY_KEY_PAYLOAD_MISMATCH"));

        String customerOrderUrl = "/api/v1/storefront/orders/" + orderId;
        mockMvc.perform(get(customerOrderUrl).header("Authorization", customerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentMethod").value("COD"))
                .andExpect(jsonPath("$.paymentStatus").value("UNPAID"));
        mockMvc.perform(get(customerOrderUrl).header("Authorization", "Bearer " + customerBAuth.accessToken()))
                .andExpect(status().isNotFound());

        String branchBToken = fixtureStaffToken("BRANCH_MANAGER", branchB.id());
        String branchAToken = "Bearer " + branchAManagerAuth.accessToken();
        String deliveryUrl = "/api/v1/admin/orders/" + orderId + "/delivery";
        mockMvc.perform(get("/api/v1/admin/orders").param("fulfilmentType", "DELIVERY")
                        .header("Authorization", branchBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].id").value(orderId.toString()))
                .andExpect(jsonPath("$.items[0].paymentMethod").value("COD"));
        mockMvc.perform(get(deliveryUrl).header("Authorization", branchBToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderId").value(orderId.toString()))
                .andExpect(jsonPath("$.branchId").value(branchB.id().toString()));
        mockMvc.perform(get("/api/v1/admin/orders").param("fulfilmentType", "DELIVERY")
                        .header("Authorization", branchAToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty());
        mockMvc.perform(get("/api/v1/admin/orders").param("branchId", branchB.id().toString())
                        .header("Authorization", branchAToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));
        mockMvc.perform(get(deliveryUrl).header("Authorization", branchAToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));
        mockMvc.perform(get(deliveryUrl).header("Authorization", fixtureStaffToken("INVENTORY_STAFF", branchB.id())))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("AUTH_FORBIDDEN_ROLE"));
    }

    @Test
    void test040_bug011_storefrontOrderEndpointRefusesOnlinePaymentAndPickup() throws Exception {
        receive(branchA.id(), 2);
        String token = "Bearer " + customerAAuth.accessToken();
        UUID customerId = customerAAuth.customer().id();
        Long ordersBefore = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM orders WHERE customer_id = ?", Long.class, customerId);
        int stockBefore = inventoryService.getAvailableStock(branchA.id(), product.id());
        String pickupBody = """
                {
                  "fulfilmentType": "PICKUP",
                  "pickupBranchId": "%s",
                  "paymentMethod": "%s",
                  "recipientName": "Fixture Recipient",
                  "recipientPhone": "0900000000",
                  "confirmedTotalAmount": "1000000.00",
                  "items": [{"productId": "%s", "quantity": 2}]
                }
                """;
        // The exact BUG-011 request: online payment for a home delivery, with no confirmed processing branch, so
        // that only the COD rule can refuse it (an older check refuses a confirmed branch with the same code).
        String onlineDeliveryBody = """
                {
                  "fulfilmentType": "DELIVERY",
                  "paymentMethod": "ONLINE_GATEWAY",
                  "recipientName": "Fixture Recipient",
                  "recipientPhone": "0900000000",
                  "deliveryStreetAddress": "10 Fixture Street",
                  "deliveryDistrict": "Fixture District",
                  "deliveryCity": "Fixture City",
                  "deliveryLatitude": 10.775,
                  "deliveryLongitude": 106.7,
                  "confirmedTotalAmount": "535000.00",
                  "items": [{"productId": "%s", "quantity": 1}]
                }
                """.formatted(product.id());
        // Since TASK-044 an online-payment order is sent to POST /storefront/orders/online first
        // (ONLINE_CHECKOUT_REQUIRED); pickup and any other payment method still get COD_DELIVERY_REQUIRED.
        List<List<String>> bodiesAndCodes = List.of(
                List.of(pickupBody.formatted(branchA.id(), "ONLINE_GATEWAY", product.id()), "ONLINE_CHECKOUT_REQUIRED"),
                List.of(pickupBody.formatted(branchA.id(), "PAY_AT_PICKUP", product.id()), "COD_DELIVERY_REQUIRED"),
                List.of(pickupBody.formatted(branchA.id(), "COD", product.id()), "COD_DELIVERY_REQUIRED"),
                List.of(onlineDeliveryBody, "ONLINE_CHECKOUT_REQUIRED"));
        for (List<String> bodyAndCode : bodiesAndCodes) {
            mockMvc.perform(post("/api/v1/storefront/orders")
                            .header("Authorization", token)
                            .header("Idempotency-Key", "test-040-" + UUID.randomUUID())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(bodyAndCode.get(0)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errorCode").value(bodyAndCode.get(1)));
        }

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM orders WHERE customer_id = ?", Long.class, customerId))
                .isEqualTo(ordersBefore);
        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(stockBefore);
        // Refused before the idempotency record is written, so a retry with the same key is checked again.
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM idempotency_records WHERE idempotency_key LIKE 'test-040-%'", Long.class))
                .isZero();
    }

    private void assertCodDeliveryQuote(String token, UUID branchId) throws Exception {
        mockMvc.perform(post("/api/v1/storefront/orders/quote")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "fulfilmentType": "DELIVERY",
                                  "deliveryLatitude": 10.775,
                                  "deliveryLongitude": 106.7,
                                  "items": [{"productId": "%s", "quantity": 1}]
                                }
                                """.formatted(product.id())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.processingBranchId").value(branchId.toString()))
                .andExpect(jsonPath("$.totalAmount").value("535000.00"));
    }

    private String codCheckoutBody(UUID branchId) {
        return """
                {
                  "fulfilmentType": "DELIVERY",
                  "paymentMethod": "COD",
                  "recipientName": "Fixture Recipient",
                  "recipientPhone": "0900000000",
                  "deliveryStreetAddress": "10 Fixture Street",
                  "deliveryDistrict": "Fixture District",
                  "deliveryCity": "Fixture City",
                  "deliveryLatitude": 10.775,
                  "deliveryLongitude": 106.7,
                  "confirmedTotalAmount": "535000.00",
                  "confirmedProcessingBranchId": "%s",
                  "items": [{"productId": "%s", "quantity": 1}]
                }
                """.formatted(branchId, product.id());
    }

    private org.springframework.test.web.servlet.ResultActions performCodCheckout(String token, String key, String body)
            throws Exception {
        return mockMvc.perform(post("/api/v1/storefront/orders/cod")
                .header("Authorization", token)
                .header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    private String fixtureStaffToken(String role, UUID branchId) {
        String email = "staff-" + UUID.randomUUID() + "@example.com";
        identityService.createStaff(email, "Secret123!", "Fixture Staff", "0900000000", Set.of(role), Set.of(branchId),
                headOfficeAuth.staff().id());
        return "Bearer " + identityService.login(email, "Secret123!").accessToken();
    }

    @Test
    void test023_sameTransferAffectsStockOncePerTransition() throws Exception {
        UUID actor = headOfficeAuth.staff().id();
        inventoryService.recordGoodsReceipt(
                branchA.id(), "Da Lat Farm", null, null, List.of(new GoodsReceiptLineInput(product.id(), 10)), actor);
        inventoryService.recordGoodsReceipt(
                branchB.id(), "Da Lat Farm", null, null, List.of(new GoodsReceiptLineInput(product.id(), 5)), actor);
        var lines = List.of(new StockTransferLineInput(product.id(), 2, null));
        UUID transferId = inventoryService.createStockTransfer(branchA.id(), branchB.id(), null, lines, actor).id();

        assertExactlyOneTransferTransition(() -> inventoryService.dispatchStockTransfer(
                transferId, null, lines, actor, true, Set.of()));
        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(8);

        assertExactlyOneTransferTransition(() -> inventoryService.receiveStockTransfer(
                transferId, null, lines, actor, true, Set.of()));
        assertThat(inventoryService.getAvailableStock(branchB.id(), product.id())).isEqualTo(7);
    }

    private void assertExactlyOneTransferTransition(Runnable transition) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        Callable<String> request = () -> {
            ready.countDown();
            if (!start.await(10, TimeUnit.SECONDS)) {
                throw new IllegalStateException("Timed out waiting to start both requests");
            }
            try {
                transition.run();
                return "SUCCESS";
            } catch (FlowerChainException e) {
                return e.getErrorCode();
            }
        };
        try {
            Future<String> first = pool.submit(request);
            Future<String> second = pool.submit(request);
            assertThat(ready.await(10, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            assertThat(List.of(first.get(15, TimeUnit.SECONDS), second.get(15, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder("SUCCESS", "INVALID_TRANSFER_STATE");
        } finally {
            pool.shutdownNow();
        }
    }

    // ------------------------------------------------------------------------------- TEST-068 (TASK-045)

    @Test
    void test068_vnpayIpnPaysTheSessionOrderOnceAndALateSecondCaptureIsKeptForRefund() throws Exception {
        receive(branchA.id(), 3);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "ONLINE_GATEWAY", 2, "1000000.00");
        UUID customerId = customerAAuth.customer().id();
        CheckoutSessionDto first = checkoutGatewayService.createCheckoutSession(customerId, order.id(), "vnpay", "127.0.0.1");
        CheckoutSessionDto second = checkoutGatewayService.createCheckoutSession(customerId, order.id(), "vnpay", "127.0.0.1");
        assertThat(countFor("payment_checkout_sessions", order.id())).isEqualTo(2);

        // A forged notification changes nothing.
        Map<String, String> forged = vnpayIpnFields(first.reference(), "10000001", "100000000");
        forged.put("vnp_SecureHash", "00".repeat(64));
        postVnPayIpn(forged).andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("97"));
        assertThat(countFor("payment_webhook_events", order.id())).isZero();

        // The signed notification for the first session pays the order once; a retry is acknowledged as done.
        Map<String, String> paid = signedVnPayIpn(vnpayIpnFields(first.reference(), "10000001", "100000000"));
        postVnPayIpn(paid).andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("00"));
        postVnPayIpn(paid).andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("02"));
        assertPaidExactlyOnce(order.id());
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT status FROM payment_checkout_sessions WHERE provider_reference = ?",
                        String.class, first.reference()))
                .isEqualTo("PAID");

        // The customer also paid in the second tab: the money is kept as NEEDS_REFUND and the branch is told.
        Map<String, String> late = signedVnPayIpn(vnpayIpnFields(second.reference(), "10000002", "100000000"));
        postVnPayIpn(late).andExpect(status().isOk()).andExpect(jsonPath("$.RspCode").value("02"));
        assertThat(countFor("payments", order.id())).isEqualTo(2);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM payments WHERE order_id = ? AND status = 'NEEDS_REFUND'",
                        Long.class, order.id()))
                .isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM notifications WHERE order_id = ? AND event_type = 'PAYMENT_NEEDS_REFUND'",
                        Long.class, order.id()))
                .isEqualTo(1);
        assertPaidExactlyOnce(order.id());

        // The shared-secret test route cannot pay a cash-on-delivery order, even with a valid signature.
        OrderDetailDto cod = placePickupOrder(customerAAuth, branchA.id(), "PAY_AT_PICKUP", 1, "500000.00");
        String codPayload = webhookPayload("evt_cod_" + cod.id(), "txn_cod_" + cod.id(), cod.id())
                .replace("1000000.00", "500000.00");
        postWebhook(paymentService.computeHmacSignature(codPayload), codPayload)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("ORDER_NOT_ONLINE_PAYMENT"));
        assertThat(countFor("payments", cod.id())).isZero();
    }

    private static Map<String, String> vnpayIpnFields(String txnRef, String transactionNo, String amountTimes100) {
        Map<String, String> fields = new TreeMap<>();
        fields.put("vnp_Amount", amountTimes100);
        fields.put("vnp_BankCode", "NCB");
        fields.put("vnp_OrderInfo", "Thanh toan don hoa");
        fields.put("vnp_PayDate", "20261209103000");
        fields.put("vnp_ResponseCode", "00");
        fields.put("vnp_TmnCode", VNPAY_TMN);
        fields.put("vnp_TransactionNo", transactionNo);
        fields.put("vnp_TransactionStatus", "00");
        fields.put("vnp_TxnRef", txnRef);
        return fields;
    }

    /** Signs independently of the code under test: HMAC-SHA512 over the sorted, form-encoded fields (VNPay 2.1.0). */
    private static Map<String, String> signedVnPayIpn(Map<String, String> fields) throws Exception {
        StringBuilder hashData = new StringBuilder();
        for (Map.Entry<String, String> e : new TreeMap<>(fields).entrySet()) {
            if (hashData.length() > 0) {
                hashData.append('&');
            }
            hashData.append(e.getKey()).append('=').append(URLEncoder.encode(e.getValue(), StandardCharsets.US_ASCII));
        }
        Mac mac = Mac.getInstance("HmacSHA512");
        mac.init(new SecretKeySpec(VNPAY_SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
        Map<String, String> signed = new TreeMap<>(fields);
        signed.put("vnp_SecureHash",
                HexFormat.of().formatHex(mac.doFinal(hashData.toString().getBytes(StandardCharsets.UTF_8))));
        signed.put("vnp_SecureHashType", "HmacSHA512");
        return signed;
    }

    private ResultActions postVnPayIpn(Map<String, String> params) throws Exception {
        var request = get("/api/v1/webhooks/payments/vnpay/ipn");
        for (Map.Entry<String, String> e : params.entrySet()) {
            request = request.param(e.getKey(), e.getValue());
        }
        return mockMvc.perform(request);
    }

    // ------------------------------------------------------------------------------- TEST-070 (TASK-045)

    @Test
    void test070_payosWebhookPaysTheSessionOrderOnceAndForgeriesChangeNothing() throws Exception {
        receive(branchA.id(), 2);
        OrderDetailDto order = placePickupOrder(customerAAuth, branchA.id(), "ONLINE_GATEWAY", 2, "1000000.00");
        // PayOS links are created by an HTTP call to PayOS, so the session row is written directly here.
        String reference = String.valueOf(300_000_000_000_000L + (System.nanoTime() % 99_999_999_999_999L));
        jdbcTemplate.update("""
                INSERT INTO payment_checkout_sessions
                    (id, order_id, provider, provider_reference, amount, currency_code, status, expires_at)
                VALUES (?, ?, 'payos', ?, 1000000.00, 'VND', 'OPEN', now() + interval '15 minutes')
                """, UUID.randomUUID(), order.id(), reference);

        Map<String, String> data = payosData(reference, "1000000", "FT26120900" + reference.substring(10));

        // Signed over different data (the amount changed after signing): refused before anything is stored.
        Map<String, String> tampered = new TreeMap<>(data);
        tampered.put("amount", "1000");
        postPayOs(payosBody(tampered, payosSignature(data)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("WEBHOOK_SIGNATURE_INVALID"));
        assertThat(countFor("payment_webhook_events", order.id())).isZero();

        String body = payosBody(data, payosSignature(data));
        postPayOs(body).andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.outcome").value("PROCESSED"));
        postPayOs(body).andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("ALREADY_PROCESSED_IDEMPOTENT"));

        assertPaidExactlyOnce(order.id());
        assertThat(countFor("payments", order.id())).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT provider || ':' || provider_transaction_id || ':' || status FROM payments WHERE order_id = ?",
                        String.class, order.id()))
                .isEqualTo("payos:" + data.get("reference") + ":CAPTURED");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT status FROM payment_checkout_sessions WHERE provider_reference = ?",
                        String.class, reference))
                .isEqualTo("PAID");
    }

    private static Map<String, String> payosData(String orderCode, String amount, String bankReference) {
        Map<String, String> data = new TreeMap<>();
        data.put("orderCode", orderCode);
        data.put("amount", amount);
        data.put("description", "FC" + orderCode.substring(8));
        data.put("accountNumber", "12345678");
        data.put("reference", bankReference);
        data.put("transactionDateTime", "2026-12-09 10:30:00");
        data.put("currency", "VND");
        data.put("paymentLinkId", "it" + orderCode);
        data.put("code", "00");
        data.put("desc", "success");
        return data;
    }

    /** Signs independently of the code under test: HMAC-SHA256 over the sorted key=value pairs of data (PayOS). */
    private static String payosSignature(Map<String, String> data) throws Exception {
        String signData = new TreeMap<>(data).entrySet().stream()
                .map(e -> e.getKey() + "=" + e.getValue())
                .collect(java.util.stream.Collectors.joining("&"));
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(PAYOS_CHECKSUM_KEY.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(signData.getBytes(StandardCharsets.UTF_8)));
    }

    private static String payosBody(Map<String, String> data, String signature) {
        // orderCode and amount are JSON numbers, as PayOS sends them; the other fields are strings.
        String dataJson = data.entrySet().stream()
                .map(e -> "\"" + e.getKey() + "\":" + (Set.of("orderCode", "amount").contains(e.getKey())
                        ? e.getValue() : "\"" + e.getValue() + "\""))
                .collect(java.util.stream.Collectors.joining(",", "{", "}"));
        return "{\"code\":\"00\",\"desc\":\"success\",\"success\":true,\"data\":" + dataJson
                + ",\"signature\":\"" + signature + "\"}";
    }

    private ResultActions postPayOs(String body) throws Exception {
        return mockMvc.perform(post("/api/v1/webhooks/payments/payos/notify")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
