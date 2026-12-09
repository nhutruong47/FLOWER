package com.flowerchain.order.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.web.OrderController.OrderItemRequest;
import com.flowerchain.order.web.OrderController.PlaceOrderRequest;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import com.flowerchain.shared.api.IdempotencyExecutor;
import com.flowerchain.shared.api.OnlinePaymentAvailability;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/**
 * TEST-060: the online checkout only accepts online delivery orders, and only when a gateway is configured.
 * TEST-067: the generic order endpoint refuses online-payment orders.
 */
class OnlineCheckoutEndpointTest {

    private final IdempotencyExecutor idempotencyExecutor = mock(IdempotencyExecutor.class);
    private final BranchAuthorizationGuard guard = mock(BranchAuthorizationGuard.class);
    private final OnlinePaymentAvailability availability = mock(OnlinePaymentAvailability.class);
    private final OrderController controller = new OrderController(
            mock(OrderService.class), mock(BranchApi.class), guard, idempotencyExecutor, availability);

    private static PlaceOrderRequest request(String paymentMethod, UUID confirmedBranch) {
        return new PlaceOrderRequest("DELIVERY", null, paymentMethod, "Lan", "0900000001", "12 Nguyen Hue",
                "Quan 1", "HCM", 10.77, 106.70, null, null, "485000.00", confirmedBranch,
                List.of(new OrderItemRequest(UUID.randomUUID(), 1)));
    }

    @Test
    void test060_onlineCheckoutGuards() {
        when(guard.requireCustomerPrincipal()).thenReturn(FlowerChainPrincipal.customer(UUID.randomUUID(), "c@x.vn"));
        UUID branch = UUID.randomUUID();

        assertThatThrownBy(() -> controller.placeOnlineStorefrontOrder("k1", request("COD", branch)))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("ONLINE_DELIVERY_REQUIRED"));
        assertThatThrownBy(() -> controller.placeOnlineStorefrontOrder("k1", request("ONLINE_GATEWAY", null)))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("ORDER_BRANCH_CONFIRMATION_REQUIRED"));

        when(availability.isOnlinePaymentAvailable()).thenReturn(false);
        assertThatThrownBy(() -> controller.placeOnlineStorefrontOrder("k1", request("ONLINE_GATEWAY", branch)))
                .satisfies(ex -> {
                    FlowerChainException fce = (FlowerChainException) ex;
                    assertThat(fce.getErrorCode()).isEqualTo("ONLINE_PAYMENT_UNAVAILABLE");
                    assertThat(fce.getStatus().value()).isEqualTo(409);
                });

        // The generic order endpoint no longer takes online orders (security review finding #5).
        assertThatThrownBy(() -> controller.placeStorefrontOrder("k1", request("ONLINE_GATEWAY", branch)))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("ONLINE_CHECKOUT_REQUIRED"));

        // The COD checkout keeps refusing online orders (TEST-025 expectation).
        assertThatThrownBy(() -> controller.placeCodStorefrontOrder("k1", request("ONLINE_GATEWAY", branch)))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("COD_DELIVERY_REQUIRED"));
        verify(idempotencyExecutor, never()).executeIdempotentlySerialized(
                anyString(), anyString(), anyString(), anyString(), any(), any());

        when(availability.isOnlinePaymentAvailable()).thenReturn(true);
        controller.placeOnlineStorefrontOrder("k1", request("ONLINE_GATEWAY", branch));
        verify(idempotencyExecutor).executeIdempotentlySerialized(
                anyString(), anyString(), anyString(), anyString(), any(), any());
    }
}
