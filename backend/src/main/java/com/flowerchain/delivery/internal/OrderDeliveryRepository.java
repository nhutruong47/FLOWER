package com.flowerchain.delivery.internal;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderDeliveryRepository extends JpaRepository<OrderDeliveryEntity, UUID> {

    Optional<OrderDeliveryEntity> findByOrderId(UUID orderId);
}
