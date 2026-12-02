package com.flowerchain.inventory.internal;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StockTransferRepository extends JpaRepository<StockTransferEntity, UUID> {

    @Query(value = "SELECT nextval('inventory_document_number_seq')", nativeQuery = true)
    long nextTransferNumber();

    @Query("SELECT st.sourceBranchId FROM StockTransferEntity st WHERE st.id = :id")
    Optional<UUID> findSourceBranchId(@Param("id") UUID id);

    @Query("SELECT st.targetBranchId FROM StockTransferEntity st WHERE st.id = :id")
    Optional<UUID> findTargetBranchId(@Param("id") UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT st FROM StockTransferEntity st WHERE st.id = :id")
    Optional<StockTransferEntity> findByIdForUpdate(@Param("id") UUID id);

    List<StockTransferEntity> findAllByOrderByCreatedAtDesc();
}
