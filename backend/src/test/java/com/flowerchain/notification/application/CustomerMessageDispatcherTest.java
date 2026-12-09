package com.flowerchain.notification.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.customer.api.CustomerDto;
import com.flowerchain.notification.internal.ExternalNotificationGateway;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderPlacedEvent;
import com.flowerchain.order.api.OrderApi.OrderStatusChangedEvent;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** TEST-061: customer email/Zalo messages are sent after commit when configured, and cost nothing when not. */
class CustomerMessageDispatcherTest {

    private final ExternalNotificationGateway gateway = mock(ExternalNotificationGateway.class);
    private final CustomerApi customerApi = mock(CustomerApi.class);
    private final OrderApi orderApi = mock(OrderApi.class);
    private final CustomerMessageDispatcher dispatcher = new CustomerMessageDispatcher(gateway, customerApi, orderApi);
    private final UUID customerId = UUID.randomUUID();

    @Test
    void test061_noChannelConfiguredMeansNoLookupsAndNoMessages() {
        dispatcher.onOrderPlaced(new OrderPlacedEvent(
                UUID.randomUUID(), "ORD-000300", customerId, UUID.randomUUID(), "DELIVERY", "485000.00"));
        verifyNoInteractions(customerApi, orderApi);
    }

    @Test
    void test061_orderPlacedSendsEmailAndZaloToTheOrderingCustomer() {
        when(gateway.isEmailEnabled()).thenReturn(true);
        when(customerApi.getCustomerOrThrow(customerId))
                .thenReturn(new CustomerDto(customerId, "lan@example.vn", "Lan", "0900000001", "ACTIVE"));

        dispatcher.onOrderPlaced(new OrderPlacedEvent(
                UUID.randomUUID(), "ORD-000300", customerId, UUID.randomUUID(), "DELIVERY", "485000.00"));

        verify(gateway, timeout(2000)).sendEmail(eq("lan@example.vn"), eq("Đã nhận đơn ORD-000300"), anyString());
        verify(gateway, timeout(2000)).sendZaloZns(eq("0900000001"), anyString(), anyMap());
    }

    @Test
    void test061_onlyCustomerFacingStatusChangesAreMessaged() {
        when(gateway.isEmailEnabled()).thenReturn(true);
        dispatcher.onOrderStatusChanged(new OrderStatusChangedEvent(
                UUID.randomUUID(), "ORD-000300", customerId, UUID.randomUUID(), "CONFIRMED", "PREPARING"));
        verifyNoInteractions(customerApi);
        assertThat(CustomerMessageDispatcher.formatVnd("485000.00")).isEqualTo("485.000 ₫");
    }
}
