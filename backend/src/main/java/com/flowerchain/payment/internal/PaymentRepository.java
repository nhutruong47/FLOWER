package com.flowerchain.payment.internal;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<PaymentEntity, UUID> {

    Optional<PaymentEntity> findByProviderAndProviderTransactionId(String provider, String providerTransactionId);

    List<PaymentEntity> findByOrderIdOrderByCreatedAtDesc(UUID orderId);
}
