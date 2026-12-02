package com.flowerchain.notification.api;

import java.time.Instant;
import java.util.UUID;

public interface NotificationApi {

    record NotificationDto(
            UUID id,
            String recipientType,
            UUID branchId,
            UUID customerId,
            UUID orderId,
            String eventType,
            String title,
            String message,
            boolean isRead,
            Instant createdAt) {}
}
