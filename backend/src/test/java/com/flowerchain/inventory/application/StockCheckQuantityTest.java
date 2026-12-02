package com.flowerchain.inventory.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.catalog.api.CatalogApi;
import com.flowerchain.inventory.internal.BranchInventoryEntity;
import com.flowerchain.inventory.internal.BranchInventoryRepository;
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
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * TEST-034 (stock check part): a stock check refuses a quantity that is not positive instead of skipping it, so a
 * wrapped-round quantity can never pass as "in stock" (BUG-015, REQ-007, FR-015).
 */
class StockCheckQuantityTest {

    private static final Instant NOW = Instant.parse("2026-12-02T08:00:00Z");
    private final BranchInventoryRepository inventoryRepository = mock(BranchInventoryRepository.class);
    private final InventoryService service = new InventoryService(
            inventoryRepository,
            mock(InventoryMovementRepository.class),
            mock(GoodsReceiptRepository.class),
            mock(GoodsReceiptLineRepository.class),
            mock(StockAdjustmentRepository.class),
            mock(StockTransferRepository.class),
            mock(StockTransferLineRepository.class),
            mock(BranchApi.class),
            mock(CatalogApi.class),
            Clock.fixed(NOW, ZoneOffset.UTC));
    private final UUID branchId = UUID.randomUUID();
    private final UUID productId = UUID.randomUUID();

    @Test
    void test034_aQuantityThatIsNotPositiveIsRefusedByTheStockCheck() {
        for (int quantity : new int[] {0, -1, Integer.MIN_VALUE}) {
            assertThatExceptionOfType(FlowerChainException.class)
                    .isThrownBy(() -> service.hasSufficientStock(branchId, Map.of(productId, quantity)))
                    .satisfies(ex -> {
                        assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                        assertThat(ex.getErrorCode()).isEqualTo("INVALID_QUANTITY");
                    });
            assertThatExceptionOfType(FlowerChainException.class)
                    .isThrownBy(() -> service.findBranchesWithSufficientStock(List.of(branchId), Map.of(productId, quantity)));
        }
    }

    @Test
    void test034_aPositiveQuantityIsStillComparedWithTheStock() {
        when(inventoryRepository.findByBranchIdAndProductId(branchId, productId))
                .thenReturn(Optional.of(new BranchInventoryEntity(UUID.randomUUID(), branchId, productId, 2, 0, NOW)));

        assertThat(service.hasSufficientStock(branchId, Map.of(productId, 2))).isTrue();
        assertThat(service.hasSufficientStock(branchId, Map.of(productId, 3))).isFalse();
    }
}
