package com.flowerchain.delivery.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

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
import org.springframework.http.HttpStatus;

class DeliveryServiceTest {

    private static final Instant NOW = Instant.parse("2026-11-24T09:00:00Z");

    private final OrderDeliveryRepository repository = mock(OrderDeliveryRepository.class);
    private final OrderApi orderApi = mock(OrderApi.class);
    private final DeliveryService service = new DeliveryService(repository, orderApi, Clock.fixed(NOW, ZoneOffset.UTC));
    private final UUID orderId = UUID.randomUUID();
    private final UUID branchId = UUID.randomUUID();
    private final UUID staffId = UUID.randomUUID();
    private final Set<UUID> branchScope = Set.of(branchId);

    @Test
    void createsMissingPickupTrackingWithHandoverNote() {
        stubOrder("PICKUP");
        when(repository.findByOrderId(orderId)).thenReturn(Optional.empty());
        when(repository.save(any(OrderDeliveryEntity.class))).thenAnswer(call -> call.getArgument(0));

        var tracking = service.upsertDeliveryTracking(
                orderId, null, "", " ", "Collect at front counter", staffId, false, branchScope);

        assertThat(tracking.fulfilmentType()).isEqualTo("PICKUP");
        assertThat(tracking.handoverNote()).isEqualTo("Collect at front counter");
        assertThat(tracking.courierName()).isNull();
        assertThat(tracking.trackingReference()).isNull();
        verify(repository).save(any(OrderDeliveryEntity.class));
    }

    @Test
    void rejectsCourierFieldsForPickupWithoutTouchingTracking() {
        stubOrder("PICKUP");

        assertPickupCourierRejected(() ->
                service.upsertDeliveryTracking(orderId, staffId, null, null, null, staffId, false, branchScope));
        assertPickupCourierRejected(() ->
                service.upsertDeliveryTracking(orderId, null, "Courier", null, null, staffId, false, branchScope));
        assertPickupCourierRejected(() ->
                service.upsertDeliveryTracking(orderId, null, null, "TEST-01", null, staffId, false, branchScope));
        verifyNoInteractions(repository);
    }

    @Test
    void readsAndRepairsTrackingCreatedForPickupWithTheOldDefaultType() {
        stubOrder("PICKUP");
        OrderDeliveryEntity legacy = new OrderDeliveryEntity(
                UUID.randomUUID(), orderId, branchId, "DELIVERY", staffId,
                "Legacy courier", "LEGACY", "Old note", null, NOW, NOW);
        when(repository.findByOrderId(orderId)).thenReturn(Optional.of(legacy));
        when(repository.save(legacy)).thenReturn(legacy);

        var read = service.getDeliveryTrackingOrThrow(orderId, false, branchScope);
        assertThat(read.fulfilmentType()).isEqualTo("PICKUP");
        assertThat(read.assignedDeliveryStaffId()).isNull();
        assertThat(read.courierName()).isNull();

        service.upsertDeliveryTracking(orderId, null, null, null, "New note", staffId, false, branchScope);
        assertThat(legacy.getFulfilmentType()).isEqualTo("PICKUP");
        assertThat(legacy.getTrackingReference()).isNull();
        assertThat(legacy.getCompletedAt()).isEqualTo(NOW);
    }

    @Test
    void deliveryAcceptsCourierTrackingAndBranchDenialsPrecedeTrackingAccess() {
        stubOrder("DELIVERY");
        when(repository.findByOrderId(orderId)).thenReturn(Optional.empty());
        when(repository.save(any(OrderDeliveryEntity.class))).thenAnswer(call -> call.getArgument(0));
        Set<UUID> otherBranch = Set.of(UUID.randomUUID());
        when(orderApi.getAdminOrderOrThrow(orderId, false, otherBranch))
                .thenThrow(FlowerChainException.forbidden("BRANCH_ACCESS_DENIED", "Wrong branch"));

        assertThatExceptionOfType(FlowerChainException.class)
                .isThrownBy(() -> service.upsertDeliveryTracking(
                        orderId, staffId, "Courier", "TEST-01", null, staffId, false, otherBranch))
                .satisfies(error -> assertThat(error.getErrorCode()).isEqualTo("BRANCH_ACCESS_DENIED"));
        verifyNoInteractions(repository);

        var tracking = service.upsertDeliveryTracking(
                orderId, staffId, "Courier", "TEST-01", "Handle upright", staffId, false, branchScope);
        assertThat(tracking.fulfilmentType()).isEqualTo("DELIVERY");
        assertThat(tracking.assignedDeliveryStaffId()).isEqualTo(staffId);
        assertThat(tracking.courierName()).isEqualTo("Courier");
        assertThat(tracking.trackingReference()).isEqualTo("TEST-01");
    }

    private void stubOrder(String fulfilmentType) {
        when(orderApi.getAdminOrderOrThrow(orderId, false, branchScope))
                .thenReturn(new OrderDetailDto(
                        orderId, "ORD-01", UUID.randomUUID(), branchId, fulfilmentType,
                        "CONFIRMED", "ONLINE_GATEWAY", "PAID", "450000.00", "0.00", "0.00", "450000.00",
                        "VND", "Recipient", "0123456789", null, null, null, List.of(), NOW, NOW));
    }

    private static void assertPickupCourierRejected(org.assertj.core.api.ThrowableAssert.ThrowingCallable update) {
        assertThatExceptionOfType(FlowerChainException.class).isThrownBy(update)
                .satisfies(error -> {
                    assertThat(error.getStatus()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
                    assertThat(error.getErrorCode()).isEqualTo("PICKUP_COURIER_NOT_ALLOWED");
                });
    }
}
