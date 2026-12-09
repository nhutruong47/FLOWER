package com.flowerchain.delivery.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.delivery.internal.OrderDeliveryEntity;
import com.flowerchain.delivery.internal.OrderDeliveryRepository;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.shared.api.FlowerChainException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** TEST-059: a courier is booked at most once per order, and only for orders ready to leave the shop. */
class CourierDispatchServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-09T03:30:00Z");

    private final OrderApi orderApi = mock(OrderApi.class);
    private final BranchApi branchApi = mock(BranchApi.class);
    private final OrderDeliveryRepository deliveries = mock(OrderDeliveryRepository.class);
    private final UUID branchId = UUID.randomUUID();

    /** An API key is set, so any attempt to book would reach the (unreachable) test URL. */
    private final CourierDispatchService service = new CourierDispatchService(
            orderApi, branchApi, deliveries, new ObjectMapper(), Clock.fixed(NOW, ZoneOffset.UTC),
            "http://127.0.0.1:9", "test-key");

    private UUID order(String fulfilment, String status, String method, String paymentStatus) {
        UUID id = UUID.randomUUID();
        when(orderApi.getAdminOrderOrThrow(id, false, Set.of(branchId))).thenReturn(new OrderDetailDto(
                id, "ORD-000200", UUID.randomUUID(), branchId, fulfilment, status, method, paymentStatus,
                "450000.00", "35000.00", "0.00", "485000.00", "VND", "Lan", "0900000001",
                "12 Nguyen Hue", "Quan 1", "HCM", List.of(), NOW, NOW));
        return id;
    }

    @Test
    void test059_rejectsOrdersNotReadyAndNeverBooksTwice() {
        UUID pickup = order("PICKUP", "PREPARING", "COD", "UNPAID");
        assertThatThrownBy(() -> service.dispatchCourier(pickup, null, false, Set.of(branchId)))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("NOT_DELIVERY_ORDER"));

        UUID cancelled = order("DELIVERY", "CANCELLED", "COD", "UNPAID");
        assertThatThrownBy(() -> service.dispatchCourier(cancelled, null, false, Set.of(branchId)))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("ORDER_NOT_DISPATCHABLE"));

        UUID unpaidOnline = order("DELIVERY", "PREPARING", "ONLINE_GATEWAY", "UNPAID");
        assertThatThrownBy(() -> service.dispatchCourier(unpaidOnline, null, false, Set.of(branchId)))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("ORDER_NOT_DISPATCHABLE"));
        verify(deliveries, never()).findByOrderIdForUpdate(any());

        UUID booked = order("DELIVERY", "READY_FOR_DELIVERY", "COD", "UNPAID");
        OrderDeliveryEntity delivery = new OrderDeliveryEntity(
                UUID.randomUUID(), booked, branchId, "DELIVERY", null, null, null, null, null, null, NOW);
        delivery.recordCourierBooking("Ahamove", "AHA-777", NOW);
        when(deliveries.findByOrderIdForUpdate(booked)).thenReturn(Optional.of(delivery));

        var result = service.dispatchCourier(booked, null, false, Set.of(branchId));
        assertThat(result.status()).isEqualTo("ALREADY_DISPATCHED");
        assertThat(result.trackingReference()).isEqualTo("AHA-777");
        verify(branchApi, never()).getBranchOrThrow(any());
        verify(deliveries, never()).save(any());
    }

    @Test
    void test059_failedCourierCallFallsBackToManualWithoutRecordingABooking() {
        UUID id = order("DELIVERY", "PREPARING", "ONLINE_GATEWAY", "PAID");
        OrderDeliveryEntity delivery = new OrderDeliveryEntity(
                UUID.randomUUID(), id, branchId, "DELIVERY", null, null, null, null, null, null, NOW);
        when(deliveries.findByOrderIdForUpdate(id)).thenReturn(Optional.of(delivery));
        when(branchApi.getBranchOrThrow(branchId)).thenThrow(new IllegalStateException("branch lookup failed"));

        var result = service.dispatchCourier(id, "SGN-BIKE", false, Set.of(branchId));
        assertThat(result.status()).isEqualTo("MANUAL_BOOKING_REQUIRED");
        assertThat(result.liveApiDispatched()).isFalse();
        assertThat(delivery.getCourierName()).isNull();
        verify(deliveries, never()).save(any());
    }
}
