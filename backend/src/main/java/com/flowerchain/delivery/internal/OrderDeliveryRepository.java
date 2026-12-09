package com.flowerchain.delivery.internal;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OrderDeliveryRepository extends JpaRepository<OrderDeliveryEntity, UUID> {

    Optional<OrderDeliveryEntity> findByOrderId(UUID orderId);

    /** Row lock so two "call a courier" clicks for one order cannot book two couriers (TASK-044). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT d FROM OrderDeliveryEntity d WHERE d.orderId = :orderId")
    Optional<OrderDeliveryEntity> findByOrderIdForUpdate(@Param("orderId") UUID orderId);
}
