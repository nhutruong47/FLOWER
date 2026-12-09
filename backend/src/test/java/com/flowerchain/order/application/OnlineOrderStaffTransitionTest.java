package com.flowerchain.order.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.inventory.api.InventoryApi;
import com.flowerchain.order.internal.OrderEntity;
import com.flowerchain.order.internal.OrderLineRepository;
import com.flowerchain.order.internal.OrderRepository;
import com.flowerchain.order.internal.OrderStatusHistoryRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

/**
 * TEST-066: staff cannot move an online-payment order that is still waiting for its payment past PENDING_PAYMENT;
 * only a verified gateway notification pays it (security review of TASK-044, finding #6). Cancelling stays allowed.
 */
class OnlineOrderStaffTransitionTest {

    private static final Instant NOW = Instant.parse("2026-12-09T03:30:00Z");

    private final OrderRepository orderRepository = mock(OrderRepository.class);
    private final OrderLineRepository lineRepository = mock(OrderLineRepository.class);
    private final InventoryApi inventoryApi = mock(InventoryApi.class);
    private final OrderService orderService = new OrderService(
            orderRepository, lineRepository, mock(OrderStatusHistoryRepository.class), mock(BranchApi.class),
            mock(CustomerApi.class), mock(CatalogApi.class), inventoryApi, mock(AuditApi.class),
            mock(ApplicationEventPublisher.class), Clock.fixed(NOW, ZoneOffset.UTC));

    private OrderEntity order(String paymentMethod) {
        OrderEntity order = new OrderEntity(
                UUID.randomUUID(), "ORD-000777", UUID.randomUUID(), UUID.randomUUID(), "DELIVERY",
                "PENDING_PAYMENT", paymentMethod, "UNPAID", "VND", new BigDecimal("450000.00"), BigDecimal.ZERO,
                BigDecimal.ZERO, new BigDecimal("450000.00"), "Lan", "0900000001", "12 Nguyen Hue", "Quan 1", "HCM",
                new BigDecimal("10.770000"), new BigDecimal("106.700000"), null, null, NOW.plusSeconds(900), NOW);
        // BUG-012: a staff change reads the order with the row lock.
        when(orderRepository.findByIdForUpdate(order.getId())).thenReturn(Optional.of(order));
        when(orderRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(lineRepository.findByOrderId(order.getId())).thenReturn(List.of());
        return order;
    }

    @Test
    void test066_unpaidOnlineOrderCanOnlyBeCancelledByStaff() {
        OrderEntity online = order("ONLINE_GATEWAY");
        for (String target : List.of("CONFIRMED", "PREPARING", "READY_FOR_DELIVERY", "COMPLETED")) {
            assertThatThrownBy(() -> orderService.transitionOrderStatusByStaff(
                            online.getId(), target, null, UUID.randomUUID(), true, null))
                    .isInstanceOfSatisfying(FlowerChainException.class, problem -> {
                        assertThat(problem.getStatus().value()).isEqualTo(409);
                        assertThat(problem.getErrorCode()).isEqualTo("ORDER_AWAITING_ONLINE_PAYMENT");
                    });
        }
        verify(inventoryApi, never()).confirmOrderStockDeduction(any(), any(), any(), any(), any(), any());
        assertThat(online.getStatus()).isEqualTo("PENDING_PAYMENT");

        orderService.transitionOrderStatusByStaff(
                online.getId(), "CANCELLED", "Customer asked to cancel", UUID.randomUUID(), true, null);
        assertThat(online.getStatus()).isEqualTo("CANCELLED");
    }
}
