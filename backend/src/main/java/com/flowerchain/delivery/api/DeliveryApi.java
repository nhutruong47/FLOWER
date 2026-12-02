package com.flowerchain.delivery.api;

import java.time.Instant;
import java.util.UUID;

public interface DeliveryApi {

    record OrderDeliveryDto(
            UUID id,
            UUID orderId,
            UUID branchId,
            String fulfilmentType,
            UUID assignedDeliveryStaffId,
            String courierName,
            String trackingReference,
            String handoverNote,
            Instant dispatchedAt,
            Instant completedAt,
            Instant updatedAt) {}

    OrderDeliveryDto upsertDeliveryTracking(
            UUID orderId,
            UUID assignedDeliveryStaffId,
            String courierName,
            String trackingReference,
            String handoverNote,
            UUID staffActorId,
            boolean callerHasGlobalAccess,
            java.util.Set<UUID> callerAuthorizedBranchIds);
}
