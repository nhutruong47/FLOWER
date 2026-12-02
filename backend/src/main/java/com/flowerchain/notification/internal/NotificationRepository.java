package com.flowerchain.notification.internal;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<NotificationEntity, UUID> {

    List<NotificationEntity> findByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    List<NotificationEntity> findAllByOrderByCreatedAtDesc();
}
