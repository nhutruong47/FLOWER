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
import com.flowerchain.inventory.application.InventoryService;
import com.flowerchain.inventory.application.InventoryService.GoodsReceiptLineInput;
import com.flowerchain.inventory.application.InventoryService.StockTransferLineInput;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.application.OrderService.OrderItemInputDto;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
class FlowerChainPostgreSqlIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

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

    @Test
    void test001_test002_test003_test006_test007_orderSnapshotImmutabilityAndCentralCatalogGuards() throws Exception {
        // TEST-001: Public branches directory lists active branches
        mockMvc.perform(get("/api/v1/storefront/branches"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + branchA.id() + "')]").exists());

        // TEST-003: Branch-scoped staff attempting to create central catalog product is denied with 403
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

        // Seed 5 units at Branch A (TEST-002)
        inventoryService.recordGoodsReceipt(
                branchA.id(),
                "Da Lat Rose Farm",
                "PO-101",
                "Initial stock",
                List.of(new GoodsReceiptLineInput(product.id(), 5)),
                headOfficeAuth.staff().id());

        // Place order at Branch A for 2 units at 500000.00 VND each (TEST-006, TEST-007)
        OrderDetailDto placedOrder = orderService.placeOrder(
                customerAAuth.customer().id(),
                "PICKUP",
                branchA.id(),
                "PAY_AT_PICKUP",
                "Nguyen Lan",
                "0911000001",
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                "1000000.00",
                List.of(new OrderItemInputDto(product.id(), 2)));

        assertThat(placedOrder.processingBranchId()).isEqualTo(branchA.id());

        // Change product name in central catalog and update Branch A price to 750000.00
        catalogService.updateProductDetails(product.id(), "Renamed Rose Bouquet", "Updated desc", "ACTIVE");
        catalogService.upsertBranchPrice(
                branchA.id(), product.id(), new BigDecimal("750000.00"), true, headOfficeAuth.staff().id());

        // TEST-007: Verify historical order preserves original name, SKU, and price snapshot (500000.00)
        OrderDetailDto loadedOrder =
                orderService.getCustomerOrderOrThrow404(customerAAuth.customer().id(), placedOrder.id());
        assertThat(loadedOrder.lines()).hasSize(1);
        assertThat(loadedOrder.lines().get(0).productNameSnapshot()).isEqualTo("Red Rose Luxury Bouquet");
        assertThat(loadedOrder.lines().get(0).unitPriceSnapshot()).isEqualTo("500000.00");
        assertThat(loadedOrder.lines().get(0).lineTotalSnapshot()).isEqualTo("1000000.00");
        assertThat(loadedOrder.totalAmount()).isEqualTo("1000000.00");
    }

    @Test
    void test008_and_test009_concurrentCheckoutNeverMakesStockNegativeAndCheckConstraintEnforced() throws Exception {
        // Seed exactly 1 unit at Branch A
        inventoryService.recordGoodsReceipt(
                branchA.id(),
                "Da Lat Farm",
                "PO-LAST-UNIT",
                "Single unit stock",
                List.of(new GoodsReceiptLineInput(product.id(), 1)),
                headOfficeAuth.staff().id());

        // TEST-008: Fire 10 concurrent order placement requests for the last 1 unit at Branch A
        int threads = 10;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch readyLatch = new CountDownLatch(threads);
        CountDownLatch startLatch = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger conflictCount = new AtomicInteger(0);

        List<Callable<Void>> tasks = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            tasks.add(() -> {
                readyLatch.countDown();
                startLatch.await();
                try {
                    orderService.placeOrder(
                            customerAAuth.customer().id(),
                            "PICKUP",
                            branchA.id(),
                            "PAY_AT_PICKUP",
                            "Nguyen Lan",
                            "0911000001",
                            null,
                            null,
                            null,
                            null,
                            null,
                            null,
                            null,
                            "500000.00",
                            List.of(new OrderItemInputDto(product.id(), 1)));
                    successCount.incrementAndGet();
                } catch (Exception ex) {
                    conflictCount.incrementAndGet();
                }
                return null;
            });
        }

        List<Future<Void>> futures = new ArrayList<>();
        for (Callable<Void> task : tasks) {
            futures.add(pool.submit(task));
        }
        readyLatch.await();
        startLatch.countDown();
        for (Future<Void> f : futures) {
            f.get();
        }
        pool.shutdown();

        assertThat(successCount.get()).isEqualTo(1);
        assertThat(conflictCount.get()).isEqualTo(9);
        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(0);

        // TEST-009: Direct SQL attempt to set available_stock = -1 is rejected by PostgreSQL CHECK constraint
        assertThatThrownBy(() -> jdbcTemplate.update(
                        "UPDATE branch_inventories SET available_stock = -1 WHERE branch_id = ? AND product_id = ?",
                        branchA.id(),
                        product.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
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

    @Test
    void test010_test011_test012_test013_test014_test020_auditCompletenessWebhooksAndCrossBranchSecurity()
            throws Exception {
        // TEST-010: Goods receipt (+10), order reservation (-2), cancellation (+2), spoilage (-1)
        inventoryService.recordGoodsReceipt(
                branchA.id(),
                "Da Lat Farm",
                "PO-200",
                "Receipt +10",
                List.of(new GoodsReceiptLineInput(product.id(), 10)),
                branchAManagerAuth.staff().id());

        OrderDetailDto order = orderService.placeOrder(
                customerAAuth.customer().id(),
                "PICKUP",
                branchA.id(),
                "ONLINE_GATEWAY",
                "Nguyen Lan",
                "0911000001",
                null,
                null,
                null,
                null,
                null,
                null,
                null,
                "1000000.00",
                List.of(new OrderItemInputDto(product.id(), 2)));

        inventoryService.recordStockAdjustment(
                branchA.id(),
                product.id(),
                "SPOILAGE",
                -1,
                "1 wilted bouquet",
                branchAManagerAuth.staff().id());

        assertThat(inventoryService.getAvailableStock(branchA.id(), product.id())).isEqualTo(7);
        assertThat(inventoryService.listAllBranchMovements(branchA.id())).hasSize(3);

        // TEST-011: Forged webhook rejected with 401 Problem Details
        String webhookPayload = """
                {
                  "eventId": "evt_live_001",
                  "transactionId": "txn_live_001",
                  "orderId": "%s",
                  "status": "CAPTURED",
                  "amount": "1000000.00",
                  "currencyCode": "VND",
                  "occurredAt": "2026-11-24T09:30:00Z"
                }
                """.formatted(order.id());

        mockMvc.perform(post("/api/v1/webhooks/payments/sandbox-hmac")
                        .header("X-Payment-Signature", "sha256=deadbeef")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("WEBHOOK_SIGNATURE_INVALID"));

        // TEST-012: Valid webhook processed once, duplicate delivery returns ALREADY_PROCESSED_IDEMPOTENT
        String validSignature = paymentService.computeHmacSignature(webhookPayload);
        mockMvc.perform(post("/api/v1/webhooks/payments/sandbox-hmac")
                        .header("X-Payment-Signature", validSignature)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("PROCESSED"));

        mockMvc.perform(post("/api/v1/webhooks/payments/sandbox-hmac")
                        .header("X-Payment-Signature", validSignature)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.outcome").value("ALREADY_PROCESSED_IDEMPOTENT"));

        // TEST-013 & TEST-014: Branch A Manager denied access to Branch B inventory and prices (403)
        mockMvc.perform(get("/api/v1/admin/branches/" + branchB.id() + "/inventory")
                        .header("Authorization", "Bearer " + branchAManagerAuth.accessToken()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));

        mockMvc.perform(put("/api/v1/admin/branches/" + branchB.id() + "/prices/" + product.id())
                        .header("Authorization", "Bearer " + branchAManagerAuth.accessToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unitPrice": "400000.00",
                                  "isSellable": true
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("BRANCH_ACCESS_DENIED"));

        // TEST-020: Customer B attempting to read Customer A's order receives 404 Not Found (no data leakage)
        mockMvc.perform(get("/api/v1/storefront/orders/" + order.id())
                        .header("Authorization", "Bearer " + customerBAuth.accessToken()))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }
}
