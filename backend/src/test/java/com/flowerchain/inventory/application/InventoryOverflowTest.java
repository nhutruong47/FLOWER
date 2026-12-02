package com.flowerchain.inventory.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.inventory.application.InventoryService.GoodsReceiptLineInput;
import com.flowerchain.inventory.internal.BranchInventoryEntity;
import com.flowerchain.inventory.internal.BranchInventoryRepository;
import com.flowerchain.inventory.internal.GoodsReceiptEntity;
import com.flowerchain.inventory.internal.GoodsReceiptLineRepository;
import com.flowerchain.inventory.internal.GoodsReceiptRepository;
import com.flowerchain.inventory.internal.InventoryMovementRepository;
import com.flowerchain.inventory.internal.StockAdjustmentRepository;
import com.flowerchain.inventory.internal.StockTransferLineRepository;
import com.flowerchain.inventory.internal.StockTransferRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * TEST-029 / BUG-005: a goods receipt or stocktake adjustment that would overflow the stock counters is
 * rejected with 400 and leaves stock and the audit trail unchanged (REQ-007, REQ-008, FR-015). B23: there is
 * no business maximum, so a receipt that reaches exactly the technical maximum is still accepted.
 */
class InventoryOverflowTest {

    private static final Instant NOW = Instant.parse("2026-12-02T03:00:00Z");

    private final BranchInventoryRepository inventoryRepository = mock(BranchInventoryRepository.class);
    private final InventoryMovementRepository movementRepository = mock(InventoryMovementRepository.class);
    private final GoodsReceiptRepository goodsReceiptRepository = mock(GoodsReceiptRepository.class);
    private final InventoryService service = new InventoryService(
            inventoryRepository,
            movementRepository,
            goodsReceiptRepository,
            mock(GoodsReceiptLineRepository.class),
            mock(StockAdjustmentRepository.class),
            mock(StockTransferRepository.class),
            mock(StockTransferLineRepository.class),
            mock(BranchApi.class),
            mock(CatalogApi.class),
            Clock.fixed(NOW, ZoneOffset.UTC));

    private final UUID branchId = UUID.randomUUID();
    private final UUID productId = UUID.randomUUID();
    private final UUID staffId = UUID.randomUUID();
    private BranchInventoryEntity row;

    @BeforeEach
    void branchHoldsOneUnit() {
        row = new BranchInventoryEntity(UUID.randomUUID(), branchId, productId, 1, 0, NOW);
        when(inventoryRepository.findByBranchIdAndProductIdForUpdate(branchId, productId)).thenReturn(Optional.of(row));
        when(inventoryRepository.save(any(BranchInventoryEntity.class))).thenAnswer(call -> call.getArgument(0));
        when(goodsReceiptRepository.save(any(GoodsReceiptEntity.class))).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void test029_receiptThatWouldOverflowStockIsRejectedWithoutChangingStock() {
        assertThatExceptionOfType(FlowerChainException.class)
                .isThrownBy(() -> receive(Integer.MAX_VALUE))
                .satisfies(ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(ex.getErrorCode()).isEqualTo("QUANTITY_TOO_LARGE");
                });

        assertThat(row.getAvailableStock()).isEqualTo(1);
        verify(inventoryRepository, never()).save(any(BranchInventoryEntity.class));
        verify(movementRepository, never()).save(any());
    }

    @Test
    void test029_receiptThatReachesExactlyTheMaximumIsAccepted() {
        receive(Integer.MAX_VALUE - 1);

        assertThat(row.getAvailableStock()).isEqualTo(Integer.MAX_VALUE);
        verify(inventoryRepository).save(row);
        verify(movementRepository).save(any());
    }

    @Test
    void test029_stocktakeAdjustmentThatWouldOverflowStockIsRejectedWithoutChangingStock() {
        assertThatExceptionOfType(FlowerChainException.class)
                .isThrownBy(() -> service.recordStockAdjustment(
                        branchId, productId, "STOCKTAKE_ADJUSTMENT", Integer.MAX_VALUE, "Count correction", staffId))
                .satisfies(ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(ex.getErrorCode()).isEqualTo("QUANTITY_TOO_LARGE");
                });

        assertThat(row.getAvailableStock()).isEqualTo(1);
        verify(inventoryRepository, never()).save(any(BranchInventoryEntity.class));
        verify(movementRepository, never()).save(any());
    }

    private void receive(int quantity) {
        service.recordGoodsReceipt(
                branchId, "Fixture Supplier", null, null, List.of(new GoodsReceiptLineInput(productId, quantity)), staffId);
    }
}
