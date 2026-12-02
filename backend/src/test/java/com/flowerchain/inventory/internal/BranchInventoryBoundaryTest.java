package com.flowerchain.inventory.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * TEST-028: stock boundaries in the branch inventory row (REQ-007, FR-015, FR-017, FR-021). Each operation
 * is checked at exactly the stock it may use and at one unit more. A rejected operation must leave the row
 * unchanged.
 */
class BranchInventoryBoundaryTest {

    private static final Instant NOW = Instant.parse("2026-12-02T03:00:00Z");

    @Test
    void test028_reservingExactlyTheAvailableStockLeavesZero() {
        BranchInventoryEntity row = row(5, 0);

        row.reserve(5, NOW);

        assertStock(row, 0, 5);
    }

    @Test
    void test028_reservingOneMoreThanTheAvailableStockIsRejected() {
        BranchInventoryEntity row = row(5, 0);

        assertThatIllegalStateException().isThrownBy(() -> row.reserve(6, NOW));
        assertStock(row, 5, 0);
    }

    @ParameterizedTest
    @ValueSource(ints = {Integer.MIN_VALUE, -1, 0})
    void test028_reservingZeroOrANegativeQuantityIsRejected(int quantity) {
        BranchInventoryEntity row = row(5, 0);

        assertThatIllegalArgumentException().isThrownBy(() -> row.reserve(quantity, NOW));
        assertStock(row, 5, 0);
    }

    @Test
    void test028_adjustingDownToExactlyZeroIsAllowed() {
        BranchInventoryEntity row = row(3, 0);

        row.adjustAvailableStock(-3, NOW);

        assertStock(row, 0, 0);
    }

    @Test
    void test028_adjustingOneBelowZeroIsRejected() {
        BranchInventoryEntity row = row(3, 0);

        assertThatIllegalStateException().isThrownBy(() -> row.adjustAvailableStock(-4, NOW));
        assertStock(row, 3, 0);
    }

    @Test
    void test028_confirmingExactlyTheReservedStockLeavesZeroReserved() {
        BranchInventoryEntity row = row(1, 2);

        row.confirmReservation(2, NOW);

        assertStock(row, 1, 0);
    }

    @Test
    void test028_confirmingOneMoreThanTheReservedStockIsRejected() {
        BranchInventoryEntity row = row(1, 2);

        assertThatIllegalStateException().isThrownBy(() -> row.confirmReservation(3, NOW));
        assertStock(row, 1, 2);
    }

    @Test
    void test028_releasingExactlyTheReservedStockReturnsItToAvailable() {
        BranchInventoryEntity row = row(1, 2);

        row.releaseReservation(2, NOW);

        assertStock(row, 3, 0);
    }

    @Test
    void test028_releasingOneMoreThanTheReservedStockIsRejected() {
        BranchInventoryEntity row = row(1, 2);

        assertThatIllegalStateException().isThrownBy(() -> row.releaseReservation(3, NOW));
        assertStock(row, 1, 2);
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 0})
    void test028_addingZeroOrANegativeQuantityIsRejected(int quantity) {
        BranchInventoryEntity row = row(4, 0);

        assertThatIllegalArgumentException().isThrownBy(() -> row.addAvailableStock(quantity, NOW));
        assertStock(row, 4, 0);
    }

    @Test
    void test028_addingOneUnitIncreasesAvailableStockByOne() {
        BranchInventoryEntity row = row(4, 0);

        row.addAvailableStock(1, NOW);

        assertStock(row, 5, 0);
    }

    @Test
    void test028_addingStockUpToExactlyTheIntegerMaximumIsAllowed() {
        BranchInventoryEntity row = row(1, 0);

        assertThat(row.canAddAvailableStock(Integer.MAX_VALUE - 1)).isTrue();
        row.addAvailableStock(Integer.MAX_VALUE - 1, NOW);

        assertStock(row, Integer.MAX_VALUE, 0);
    }

    @Test
    void test028_addingStockBeyondTheIntegerRangeIsRejected() {
        BranchInventoryEntity row = row(1, 0);

        assertThat(row.canAddAvailableStock(Integer.MAX_VALUE)).isFalse();
        assertThatIllegalStateException().isThrownBy(() -> row.addAvailableStock(Integer.MAX_VALUE, NOW));
        assertStock(row, 1, 0);
    }

    @Test
    void test028_addingStockCountsReservedStockTowardsTheMaximum() {
        BranchInventoryEntity row = row(Integer.MAX_VALUE - 10, 10);

        assertThat(row.canAddAvailableStock(1)).isFalse();
        assertThatIllegalStateException().isThrownBy(() -> row.addAvailableStock(1, NOW));
        assertStock(row, Integer.MAX_VALUE - 10, 10);
    }

    @Test
    void test028_releasingAReservationWhenOnHandStockIsAtTheMaximumStaysInRange() {
        BranchInventoryEntity row = row(Integer.MAX_VALUE - 10, 10);

        row.releaseReservation(10, NOW);

        assertStock(row, Integer.MAX_VALUE, 0);
    }

    @Test
    void test028_adjustingUpToExactlyTheMaximumIsAllowed() {
        BranchInventoryEntity row = row(Integer.MAX_VALUE - 2, 1);

        row.adjustAvailableStock(1, NOW);

        assertStock(row, Integer.MAX_VALUE - 1, 1);
    }

    @Test
    void test028_adjustingAboveTheMaximumIsRejected() {
        BranchInventoryEntity row = row(Integer.MAX_VALUE - 1, 1);

        assertThatIllegalStateException().isThrownBy(() -> row.adjustAvailableStock(1, NOW));
        assertStock(row, Integer.MAX_VALUE - 1, 1);
    }

    private static BranchInventoryEntity row(int available, int reserved) {
        return new BranchInventoryEntity(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), available, reserved, NOW);
    }

    private static void assertStock(BranchInventoryEntity row, int expectedAvailable, int expectedReserved) {
        assertThat(row.getAvailableStock()).as("available stock").isEqualTo(expectedAvailable);
        assertThat(row.getReservedStock()).as("reserved stock").isEqualTo(expectedReserved);
    }
}
