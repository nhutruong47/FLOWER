package com.flowerchain.inventory.internal;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GoodsReceiptRepository extends JpaRepository<GoodsReceiptEntity, UUID> {

    @Query(value = "SELECT nextval('inventory_document_number_seq')", nativeQuery = true)
    long nextReceiptNumber();
}
