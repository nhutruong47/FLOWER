package com.flowerchain.shared.internal;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface IdempotencyRecordRepository extends JpaRepository<IdempotencyRecordEntity, UUID> {

    @Query(value = "SELECT 1 FROM pg_advisory_xact_lock(:lockId)", nativeQuery = true)
    int lockInTransaction(@Param("lockId") long lockId);

    Optional<IdempotencyRecordEntity> findByIdempotencyKeyAndActorScopeAndEndpointPattern(
            String idempotencyKey, String actorScope, String endpointPattern);
}
