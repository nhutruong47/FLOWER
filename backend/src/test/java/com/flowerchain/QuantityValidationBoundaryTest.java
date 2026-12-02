package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;

import com.flowerchain.inventory.web.InventoryController.CreateGoodsReceiptRequest;
import com.flowerchain.inventory.web.InventoryController.GoodsReceiptLineRequest;
import com.flowerchain.inventory.web.InventoryController.TransferDispatchLine;
import com.flowerchain.inventory.web.InventoryController.TransferReceiveLine;
import com.flowerchain.inventory.web.InventoryController.TransferRequestLine;
import com.flowerchain.order.web.OrderController.OrderItemRequest;
import com.flowerchain.order.web.OrderController.OrderQuoteRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * TEST-027: boundary values for quantity fields in order and inventory requests (REQ-007, FR-015, FR-018,
 * FR-021). Each limit is checked just below, on and just above it. There is no upper limit yet; see
 * open question B23.
 */
class QuantityValidationBoundaryTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    private final UUID productId = UUID.randomUUID();

    @BeforeAll
    static void createValidator() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        factory.close();
    }

    @ParameterizedTest
    @ValueSource(ints = {Integer.MIN_VALUE, -1, 0})
    void test027_orderItemQuantityBelowOneIsRejected(int quantity) {
        assertThat(violatedFields(new OrderItemRequest(productId, quantity))).containsExactly("quantity");
    }

    @ParameterizedTest
    @ValueSource(ints = {1, 2})
    void test027_orderItemQuantityOfOneOrMoreIsAccepted(int quantity) {
        assertThat(violatedFields(new OrderItemRequest(productId, quantity))).isEmpty();
    }

    @Test
    void test027_invalidQuantityInsideAnOrderRequestIsRejected() {
        OrderQuoteRequest request = new OrderQuoteRequest(
                null, "DELIVERY", null, 10.77, 106.70, List.of(new OrderItemRequest(productId, 0)));

        assertThat(violatedFields(request)).containsExactly("items[0].quantity");
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 0})
    void test027_goodsReceiptAndTransferQuantitiesBelowOneAreRejected(int quantity) {
        assertThat(violatedFields(new GoodsReceiptLineRequest(productId, quantity))).containsExactly("receivedQuantity");
        assertThat(violatedFields(new TransferRequestLine(productId, quantity))).containsExactly("requestedQuantity");
        assertThat(violatedFields(new TransferDispatchLine(productId, quantity))).containsExactly("dispatchedQuantity");
    }

    @Test
    void test027_goodsReceiptAndTransferQuantitiesOfOneAreAccepted() {
        assertThat(violatedFields(new GoodsReceiptLineRequest(productId, 1))).isEmpty();
        assertThat(violatedFields(new TransferRequestLine(productId, 1))).isEmpty();
        assertThat(violatedFields(new TransferDispatchLine(productId, 1))).isEmpty();
    }

    @Test
    void test027_invalidQuantityInsideAGoodsReceiptIsRejected() {
        CreateGoodsReceiptRequest request = new CreateGoodsReceiptRequest(
                "Fixture Supplier", null, null, List.of(new GoodsReceiptLineRequest(productId, 0)));

        assertThat(violatedFields(request)).containsExactly("lines[0].receivedQuantity");
    }

    @Test
    void test027_transferReceiptAllowsZeroButNotNegativeQuantity() {
        assertThat(violatedFields(new TransferReceiveLine(productId, -1, null))).containsExactly("receivedQuantity");
        assertThat(violatedFields(new TransferReceiveLine(productId, 0, "Nothing arrived"))).isEmpty();
        assertThat(violatedFields(new TransferReceiveLine(productId, 1, null))).isEmpty();
    }

    private static List<String> violatedFields(Object request) {
        Set<ConstraintViolation<Object>> violations = validator.validate(request);
        return violations.stream()
                .map(violation -> violation.getPropertyPath().toString())
                .sorted()
                .toList();
    }
}
