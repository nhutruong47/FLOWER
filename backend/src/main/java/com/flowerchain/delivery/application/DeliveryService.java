package com.flowerchain.delivery.application;

import com.flowerchain.delivery.api.DeliveryApi;
import com.flowerchain.delivery.internal.OrderDeliveryEntity;
import com.flowerchain.delivery.internal.OrderDeliveryRepository;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.api.OrderApi.OrderPlacedEvent;
import com.flowerchain.order.api.OrderApi.OrderStatusChangedEvent;
import com.flowerchain.shared.api.FlowerChainException;
import java.time.Clock;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class DeliveryService implements DeliveryApi {

    private final OrderDeliveryRepository deliveryRepository;
    private final OrderApi orderApi;
    private final Clock clock;

    public DeliveryService(
            OrderDeliveryRepository deliveryRepository,
            OrderApi orderApi,
            Clock clock) {
        this.deliveryRepository = deliveryRepository;
        this.orderApi = orderApi;
        this.clock = clock;
    }

    @EventListener
    @Transactional
    public void onOrderPlaced(OrderPlacedEvent event) {
        if (deliveryRepository.findByOrderId(event.orderId()).isEmpty()) {
            Instant now = Instant.now(clock);
            deliveryRepository.save(new OrderDeliveryEntity(
                    UUID.randomUUID(),
                    event.orderId(),
                    event.processingBranchId(),
                    event.fulfilmentType(),
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    now));
        }
    }

    @EventListener
    @Transactional
    public void onOrderStatusChanged(OrderStatusChangedEvent event) {
        deliveryRepository.findByOrderId(event.orderId()).ifPresent(delivery -> {
            Instant now = Instant.now(clock);
            if ("OUT_FOR_DELIVERY".equals(event.toStatus())) {
                delivery.markDispatched(now);
                deliveryRepository.save(delivery);
            } else if ("COMPLETED".equals(event.toStatus())) {
                delivery.markCompleted(now);
                deliveryRepository.save(delivery);
            }
        });
    }

    @Override
    @Transactional
    public OrderDeliveryDto upsertDeliveryTracking(
            UUID orderId,
            UUID assignedDeliveryStaffId,
            String courierName,
            String trackingReference,
            String handoverNote,
            UUID staffActorId,
            boolean callerHasGlobalAccess,
            Set<UUID> callerAuthorizedBranchIds) {
        OrderDetailDto order = orderApi.getAdminOrderOrThrow(orderId, callerHasGlobalAccess, callerAuthorizedBranchIds);
        boolean isPickup = "PICKUP".equals(order.fulfilmentType());
        if (isPickup && (assignedDeliveryStaffId != null
                || StringUtils.hasText(courierName) || StringUtils.hasText(trackingReference))) {
            throw FlowerChainException.unprocessable(
                    "PICKUP_COURIER_NOT_ALLOWED",
                    "Pickup order cannot have courier details",
                    "Record a handover note for pickup orders. Courier assignment and tracking apply to delivery orders.");
        }

        Instant now = Instant.now(clock);
        OrderDeliveryEntity entity = deliveryRepository.findByOrderId(orderId).orElseGet(() ->
                new OrderDeliveryEntity(
                        UUID.randomUUID(), orderId, order.processingBranchId(), order.fulfilmentType(),
                        null, null, null, null, null, null, now));
        entity.updateTracking(
                order.processingBranchId(),
                order.fulfilmentType(),
                assignedDeliveryStaffId,
                isPickup ? null : courierName,
                isPickup ? null : trackingReference,
                handoverNote,
                now);
        return toDto(deliveryRepository.save(entity), order.fulfilmentType());
    }

    @Transactional(readOnly = true)
    public OrderDeliveryDto getDeliveryTrackingOrThrow(
            UUID orderId, boolean callerHasGlobalAccess, Set<UUID> callerAuthorizedBranchIds) {
        OrderDetailDto order = orderApi.getAdminOrderOrThrow(orderId, callerHasGlobalAccess, callerAuthorizedBranchIds);
        OrderDeliveryEntity entity = deliveryRepository
                .findByOrderId(orderId)
                .orElseThrow(() -> FlowerChainException.notFound("Delivery tracking for order " + orderId + " not found."));
        return toDto(entity, order.fulfilmentType());
    }

    private OrderDeliveryDto toDto(OrderDeliveryEntity entity, String fulfilmentType) {
        boolean isPickup = "PICKUP".equals(fulfilmentType);
        return new OrderDeliveryDto(
                entity.getId(),
                entity.getOrderId(),
                entity.getBranchId(),
                fulfilmentType,
                isPickup ? null : entity.getAssignedDeliveryStaffId(),
                isPickup ? null : entity.getCourierName(),
                isPickup ? null : entity.getTrackingReference(),
                entity.getHandoverNote(),
                entity.getDispatchedAt(),
                entity.getCompletedAt(),
                entity.getUpdatedAt());
    }
}
