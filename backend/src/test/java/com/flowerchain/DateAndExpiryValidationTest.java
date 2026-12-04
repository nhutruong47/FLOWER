package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.catalog.application.CatalogService;
import com.flowerchain.catalog.internal.BranchProductPriceRepository;
import com.flowerchain.catalog.internal.ProductCategoryEntity;
import com.flowerchain.catalog.internal.ProductCategoryRepository;
import com.flowerchain.catalog.internal.ProductEntity;
import com.flowerchain.catalog.internal.ProductRepository;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.reporting.application.ReportingService;
import com.flowerchain.shared.api.FlowerChainException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class DateAndExpiryValidationTest {

    private static final Instant NOW = Instant.parse("2026-12-04T09:00:00Z");
    private static final Clock FIXED_CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    private ProductCategoryRepository categoryRepo;
    private ProductRepository productRepo;
    private BranchProductPriceRepository priceRepo;
    private CatalogService catalogService;

    @BeforeEach
    void setUp() {
        categoryRepo = mock(ProductCategoryRepository.class);
        productRepo = mock(ProductRepository.class);
        priceRepo = mock(BranchProductPriceRepository.class);
        catalogService = new CatalogService(
                categoryRepo, productRepo, priceRepo, mock(BranchApi.class), mock(AuditApi.class), FIXED_CLOCK);
    }

    @Test
    void rejectsProductCreationWhenExpiryIsBeforeStartOrAlreadyExpired() {
        UUID categoryId = UUID.randomUUID();
        when(categoryRepo.findById(categoryId))
                .thenReturn(Optional.of(new ProductCategoryEntity(categoryId, "hoa-bo", "Hoa bó", null, 1, "ACTIVE", NOW)));
        when(productRepo.findBySkuIgnoreCase("FC-TEST-1")).thenReturn(Optional.empty());

        // availableUntil <= availableFrom
        assertThatThrownBy(() -> catalogService.createProduct(
                        categoryId, "FC-TEST-1", "Test", "desc", null, "BOUQUET", "ACTIVE",
                        NOW.plusSeconds(3600), NOW.plusSeconds(1800)))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("INVALID_AVAILABILITY_WINDOW"));

        // availableUntil in the past
        assertThatThrownBy(() -> catalogService.createProduct(
                        categoryId, "FC-TEST-1", "Test", "desc", null, "BOUQUET", "ACTIVE",
                        NOW.minusSeconds(7200), NOW.minusSeconds(60)))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("PRODUCT_ALREADY_EXPIRED"));
    }

    @Test
    void rejectsOrderingExpiredOrFutureSeasonalProduct() {
        UUID branchId = UUID.randomUUID();
        UUID expiredId = UUID.randomUUID();
        ProductEntity expiredProduct = new ProductEntity(
                expiredId, UUID.randomUUID(), "FC-EXP", "Hoa mùa cũ", "desc", null, "BOUQUET", "ACTIVE",
                NOW.minusSeconds(7200), NOW.minusSeconds(1), NOW.minusSeconds(7200));
        when(productRepo.findById(expiredId)).thenReturn(Optional.of(expiredProduct));

        assertThatThrownBy(() -> catalogService.getSellableProductSnapshotForBranchOrThrow(branchId, expiredId))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("PRODUCT_AVAILABILITY_EXPIRED"));

        UUID futureId = UUID.randomUUID();
        ProductEntity futureProduct = new ProductEntity(
                futureId, UUID.randomUUID(), "FC-FUT", "Hoa sắp mở bán", "desc", null, "BOUQUET", "ACTIVE",
                NOW.plusSeconds(3600), NOW.plusSeconds(7200), NOW);
        when(productRepo.findById(futureId)).thenReturn(Optional.of(futureProduct));

        assertThatThrownBy(() -> catalogService.getSellableProductSnapshotForBranchOrThrow(branchId, futureId))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("PRODUCT_AVAILABILITY_EXPIRED"));
    }

    @Test
    void rejectsRevenueReportWhenToIsNotAfterFrom() {
        ReportingService reportingService = new ReportingService(mock(OrderApi.class), mock(BranchApi.class));
        assertThatThrownBy(() -> reportingService.getRevenueReport(Set.of(UUID.randomUUID()), NOW, NOW))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("INVALID_REPORT_DATE_RANGE"));
    }
}
