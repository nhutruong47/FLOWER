package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockingDetails;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.catalog.api.ProductSnapshotForBranch;
import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.inventory.api.InventoryApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.application.OrderService.OrderItemInputDto;
import com.flowerchain.order.internal.OrderLineRepository;
import com.flowerchain.order.internal.OrderRepository;
import com.flowerchain.order.internal.OrderStatusHistoryRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

/**
 * TEST-033 and TEST-034: the order service refuses a confirmed total that is not a plain amount (BUG-014) and
 * order lines whose merged quantity overflows (BUG-015) before it reads stock, saves or reserves anything
 * (FR-021, REQ-007, NFR-008).
 */
class OrderInputGuardsTest {

    private static final Clock FIXED_CLOCK = Clock.fixed(Instant.parse("2026-12-02T08:00:00Z"), ZoneOffset.UTC);
    private static final String PRICE = "500000.00";

    private final UUID customerId = UUID.randomUUID();
    private final UUID branchId = UUID.randomUUID();
    private final UUID productId = UUID.randomUUID();
    private final OrderRepository orderRepo = mock(OrderRepository.class);
    private final OrderLineRepository lineRepo = mock(OrderLineRepository.class);
    private final OrderStatusHistoryRepository historyRepo = mock(OrderStatusHistoryRepository.class);
    private final BranchApi branchApi = mock(BranchApi.class);
    private final CatalogApi catalogApi = mock(CatalogApi.class);
    private final InventoryApi inventoryApi = mock(InventoryApi.class);
    private final OrderService orderService = new OrderService(
            orderRepo, lineRepo, historyRepo, branchApi, mock(CustomerApi.class), catalogApi, inventoryApi,
            mock(AuditApi.class), mock(ApplicationEventPublisher.class), FIXED_CLOCK);

    @BeforeEach
    void pickupBranchWithStock() {
        Instant now = Instant.now(FIXED_CLOCK);
        when(branchApi.getActiveBranchOrThrow(branchId)).thenReturn(new BranchDto(
                branchId, "Q1", "FlowerChain Quận 1", "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh", "0900000000",
                new BigDecimal("10.7744"), new BigDecimal("106.7037"), new BigDecimal("10.00"), "08:00-21:00",
                "ACTIVE", now, now));
        when(inventoryApi.hasSufficientStock(eq(branchId), anyMap())).thenReturn(true);
        when(catalogApi.getSellableProductSnapshotForBranchOrThrow(branchId, productId))
                .thenReturn(new ProductSnapshotForBranch(productId, UUID.randomUUID(), branchId, "FC-ROSE-12",
                        "Bó hồng đỏ 12 bông", "Mô tả", null, "BOUQUET", new BigDecimal(PRICE), "VND", true));
        when(orderRepo.save(any())).thenAnswer(call -> call.getArgument(0));
        when(lineRepo.saveAll(anyList())).thenAnswer(call -> call.getArgument(0));
        when(historyRepo.save(any())).thenAnswer(call -> call.getArgument(0));
    }

    private OrderDetailDto placePickup(String confirmedTotal, List<OrderItemInputDto> items) {
        return orderService.placeOrder(customerId, "PICKUP", branchId, "PAY_AT_PICKUP", "Nguyễn Thị Hoa",
                "0912345678", null, null, null, null, null, null, null, confirmedTotal, null, items);
    }

    private FlowerChainException rejected(Runnable action) {
        try {
            action.run();
        } catch (FlowerChainException error) {
            return error;
        }
        throw new AssertionError("expected a FlowerChainException, but the call succeeded");
    }

    private void assertNothingSavedOrReserved() {
        verify(orderRepo, never()).save(any());
        assertThat(mockingDetails(inventoryApi).getInvocations())
                .noneMatch(call -> call.getMethod().getName().startsWith("reserve"));
    }

    @ParameterizedTest(name = "confirmedTotalAmount \"{0}\" is refused fast")
    @ValueSource(strings = {
        "1e4000000", "1e999999999", "5E+5", "500000e0", "-500000.00", "+500000.00", "500000.001", ".5", "500000.",
        "123456789012345678", "５０００００", "0x7A120", "NaN", "Infinity", "500 000", "500.000,00"})
    void test033_aTotalThatIsNotAPlainAmountIsRefusedBeforeAnyWork(String total) {
        FlowerChainException error = assertTimeoutPreemptively(Duration.ofSeconds(1),
                () -> rejected(() -> placePickup(total, List.of(new OrderItemInputDto(productId, 1)))));

        assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(error.getErrorCode()).isEqualTo("INVALID_CONFIRMED_TOTAL");
        // Checked with the other inputs: no branch, stock or catalog read happens first.
        assertThat(mockingDetails(branchApi).getInvocations()).isEmpty();
        assertThat(mockingDetails(inventoryApi).getInvocations()).isEmpty();
        assertThat(mockingDetails(catalogApi).getInvocations()).isEmpty();
        assertNothingSavedOrReserved();
    }

    @ParameterizedTest(name = "plain total \"{0}\" is parsed and compared")
    @ValueSource(strings = {"499999.99", " 500000.5 ", "12345678901234567.99", "99999999999999999"})
    void test033_aPlainButWrongTotalIsStillComparedWithTheOrder(String total) {
        FlowerChainException error = rejected(() -> placePickup(total, List.of(new OrderItemInputDto(productId, 1))));

        assertThat(error.getStatus()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(error.getErrorCode()).isEqualTo("ORDER_PRICE_MISMATCH");
        assertNothingSavedOrReserved();
    }

    @ParameterizedTest(name = "matching total \"{0}\" places the order")
    @ValueSource(strings = {"500000.00", "500000", "500000.0", " 500000.00 "})
    void test033_aMatchingPlainTotalPlacesTheOrder(String total) {
        OrderDetailDto order = placePickup(total, List.of(new OrderItemInputDto(productId, 1)));

        assertThat(order.totalAmount()).isEqualTo(PRICE);
        verify(orderRepo).save(any());
    }

    @Test
    void test034_mergedLinesThatOverflowAreRefusedByTheQuoteWithoutReadingStock() {
        List<OrderItemInputDto> items = List.of(
                new OrderItemInputDto(productId, Integer.MAX_VALUE), new OrderItemInputDto(productId, 2));

        FlowerChainException error = rejected(() -> orderService.quoteOrder(null, "PICKUP", branchId, null, null, items));

        assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(error.getErrorCode()).isEqualTo("INVALID_ORDER_ITEM");
        assertThat(mockingDetails(inventoryApi).getInvocations()).isEmpty();
    }

    @Test
    void test034_mergedLinesThatOverflowAreRefusedByTheOrderWithoutSavingOrReserving() {
        List<OrderItemInputDto> items = List.of(
                new OrderItemInputDto(productId, Integer.MAX_VALUE), new OrderItemInputDto(productId, 2));

        FlowerChainException error = rejected(() -> placePickup(PRICE, items));

        assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(error.getErrorCode()).isEqualTo("INVALID_ORDER_ITEM");
        assertThat(mockingDetails(inventoryApi).getInvocations()).isEmpty();
        assertNothingSavedOrReserved();
    }

    @Test
    void test034_mergedLinesThatReachExactlyTheIntLimitGoOnToTheStockCheck() {
        when(inventoryApi.hasSufficientStock(eq(branchId), anyMap())).thenReturn(false);
        List<OrderItemInputDto> items = List.of(
                new OrderItemInputDto(productId, Integer.MAX_VALUE - 1), new OrderItemInputDto(productId, 1));

        FlowerChainException error = rejected(() -> orderService.quoteOrder(null, "PICKUP", branchId, null, null, items));

        assertThat(error.getErrorCode()).isEqualTo("INVENTORY_INSUFFICIENT_STOCK");
        verify(inventoryApi).hasSufficientStock(branchId, java.util.Map.of(productId, Integer.MAX_VALUE));
    }

    @Test
    void test034_twoOrdinaryLinesOfOneProductAreStillMerged() {
        OrderDetailDto order = placePickup("1000000.00",
                List.of(new OrderItemInputDto(productId, 1), new OrderItemInputDto(productId, 1)));

        assertThat(order.totalAmount()).isEqualTo("1000000.00");
        assertThat(order.lines()).singleElement().satisfies(line -> assertThat(line.quantity()).isEqualTo(2));
    }
}
