package com.flowerchain.payment.internal;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentCheckoutSessionRepository extends JpaRepository<PaymentCheckoutSessionEntity, UUID> {

    Optional<PaymentCheckoutSessionEntity> findByProviderReference(String providerReference);

    boolean existsByProviderReference(String providerReference);

    long countByOrderId(UUID orderId);
}
