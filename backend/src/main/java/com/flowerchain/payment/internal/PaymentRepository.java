package com.flowerchain.payment.internal;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<PaymentEntity, UUID> {

    /** The order of a payment, read without loading the payment, so that the order can be locked first (BUG-012). */
    @Query("SELECT p.orderId FROM PaymentEntity p WHERE p.id = :id")
    Optional<UUID> findOrderIdById(@Param("id") UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM PaymentEntity p WHERE p.id = :id")
    Optional<PaymentEntity> findByIdForUpdate(@Param("id") UUID id);

    Optional<PaymentEntity> findByProviderAndProviderTransactionId(String provider, String providerTransactionId);

    List<PaymentEntity> findByOrderIdOrderByCreatedAtDesc(UUID orderId);
}
