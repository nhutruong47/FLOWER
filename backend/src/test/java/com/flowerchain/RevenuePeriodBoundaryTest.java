package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.inventory.api.InventoryApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.internal.OrderEntity;
import com.flowerchain.order.internal.OrderLineRepository;
import com.flowerchain.order.internal.OrderRepository;
import com.flowerchain.order.internal.OrderStatusHistoryRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

/**
 * TEST-037: a report period includes its start and excludes its end, so adjacent periods add up to the whole and an
 * order on the boundary is counted once (BUG-021, FR-034, REQ-005).
 */
class RevenuePeriodBoundaryTest {

    private static final Instant T = Instant.parse("2026-12-02T00:00:00Z");
    private static final Duration HOUR = Duration.ofHours(1);

    private final UUID branchId = UUID.randomUUID();
    private final OrderRepository orderRepo = mock(OrderRepository.class);
    private final OrderLineRepository lineRepo = mock(OrderLineRepository.class);
    private final OrderService orderService = new OrderService(
            orderRepo, lineRepo, mock(OrderStatusHistoryRepository.class), mock(BranchApi.class),
            mock(CustomerApi.class), mock(CatalogApi.class), mock(InventoryApi.class), mock(AuditApi.class),
            mock(ApplicationEventPublisher.class), Clock.fixed(T, ZoneOffset.UTC));

    private OrderEntity orderAt(Instant createdAt, String number) {
        BigDecimal total = new BigDecimal("500000.00");
        return new OrderEntity(UUID.randomUUID(), number, UUID.randomUUID(), branchId, "PICKUP", "COMPLETED",
                "PAY_AT_PICKUP", "PAID", "VND", total, BigDecimal.ZERO.setScale(2), BigDecimal.ZERO.setScale(2), total,
                "Nguyễn Thị Hoa", "0912345678", null, null, null, null, null, null, null, null, createdAt);
    }

    private List<String> numbersIn(Instant from, Instant to) {
        return orderService.findOrdersForRevenueReport(Set.of(branchId), from, to).stream()
                .map(OrderDetailDto::orderNumber)
                .toList();
    }

    @Test
    void test037_anOrderOnTheBoundaryIsCountedInTheLaterPeriodOnly() {
        when(orderRepo.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(
                orderAt(T.minus(HOUR), "BEFORE"), orderAt(T, "ON"), orderAt(T.plus(HOUR).minusNanos(1000), "LAST")));
        when(lineRepo.findByOrderId(any())).thenReturn(List.of());

        List<String> earlier = numbersIn(T.minus(HOUR), T);
        List<String> later = numbersIn(T, T.plus(HOUR));
        List<String> whole = numbersIn(T.minus(HOUR), T.plus(HOUR));

        assertThat(earlier).containsExactly("BEFORE");
        assertThat(later).containsExactlyInAnyOrder("ON", "LAST");
        assertThat(earlier.size() + later.size()).isEqualTo(whole.size()).isEqualTo(3);
    }

    @Test
    void test037_anEmptyPeriodHasNoOrders() {
        when(orderRepo.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(orderAt(T, "ON")));
        when(lineRepo.findByOrderId(any())).thenReturn(List.of());

        assertThat(numbersIn(T, T)).isEmpty();
    }
}
