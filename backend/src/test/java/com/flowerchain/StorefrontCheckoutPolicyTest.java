package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.inventory.api.InventoryApi;
import com.flowerchain.order.application.OrderService.OrderItemInputDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.internal.OrderLineRepository;
import com.flowerchain.order.internal.OrderRepository;
import com.flowerchain.order.internal.OrderStatusHistoryRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

/**
 * TEST-040: the storefront checkout accepts only a home delivery paid by cash on delivery (BUG-011, REQ-018,
 * DEC-026). Anything else is refused with 400 COD_DELIVERY_REQUIRED before the customer, branch, catalog or stock is
 * looked at, so no unpaid online order is created.
 */
class StorefrontCheckoutPolicyTest {

    private final UUID customerId = UUID.randomUUID();
    private final UUID branchId = UUID.randomUUID();
    private final List<OrderItemInputDto> items = List.of(new OrderItemInputDto(UUID.randomUUID(), 1));

    private final OrderRepository orderRepo = mock(OrderRepository.class);
    private final OrderLineRepository lineRepo = mock(OrderLineRepository.class);
    private final OrderStatusHistoryRepository historyRepo = mock(OrderStatusHistoryRepository.class);
    private final BranchApi branchApi = mock(BranchApi.class);
    private final CustomerApi customerApi = mock(CustomerApi.class);
    private final CatalogApi catalogApi = mock(CatalogApi.class);
    private final InventoryApi inventoryApi = mock(InventoryApi.class);
    private final AuditApi auditApi = mock(AuditApi.class);
    private final ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
    private final OrderService orderService = new OrderService(
            orderRepo, lineRepo, historyRepo, branchApi, customerApi, catalogApi, inventoryApi, auditApi, publisher,
            Clock.fixed(Instant.parse("2026-12-02T03:00:00Z"), ZoneOffset.UTC));

    private void checkout(String fulfilmentType, String paymentMethod, UUID pickupBranchId, UUID confirmedBranchId) {
        orderService.placeStorefrontCheckoutOrder(
                customerId, fulfilmentType, pickupBranchId, paymentMethod, "Lê Hoa", "0912345678",
                "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh", 10.7745, 106.7038, null, null, "535000.00",
                confirmedBranchId, items);
    }

    @ParameterizedTest(name = "{0} paid by {1} is refused")
    @CsvSource({
        "DELIVERY, ONLINE_GATEWAY", "PICKUP, ONLINE_GATEWAY", "PICKUP, PAY_AT_PICKUP", "PICKUP, COD",
        "DELIVERY, PAY_AT_PICKUP", "delivery, online_gateway"
    })
    void test040_onlyHomeDeliveryPaidByCashOnDeliveryIsAccepted(String fulfilmentType, String paymentMethod) {
        UUID pickup = fulfilmentType.equalsIgnoreCase("PICKUP") ? branchId : null;
        for (UUID confirmed : new UUID[] {null, branchId}) {
            assertThatThrownBy(() -> checkout(fulfilmentType, paymentMethod, pickup, confirmed))
                    .isInstanceOfSatisfying(FlowerChainException.class, e -> {
                        org.assertj.core.api.Assertions.assertThat(e.getStatus().value()).isEqualTo(400);
                        org.assertj.core.api.Assertions.assertThat(e.getErrorCode()).isEqualTo("COD_DELIVERY_REQUIRED");
                    });
        }
        verifyNoInteractions(customerApi, branchApi, catalogApi, inventoryApi, orderRepo, lineRepo, historyRepo,
                auditApi, publisher);
    }

    @Test
    void test040_aCashOnDeliveryHomeDeliveryGoesOnToTheNormalOrderRules() {
        // The order rules start by loading the customer; a marker exception shows the request got that far.
        when(customerApi.getCustomerOrThrow(any())).thenThrow(new IllegalStateException("reached the order rules"));
        assertThatThrownBy(() -> checkout(" delivery ", "cod", null, branchId))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("reached the order rules");
        verify(customerApi).getCustomerOrThrow(customerId);
    }
}
