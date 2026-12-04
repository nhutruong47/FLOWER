package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;

import com.flowerchain.branch.web.BranchController.UpsertBranchRequest;
import com.flowerchain.catalog.web.CatalogController.CreateCategoryRequest;
import com.flowerchain.catalog.web.CatalogController.UpsertProductRequest;
import com.flowerchain.customer.web.StorefrontCustomerController.CustomerRegisterRequest;
import com.flowerchain.delivery.web.DeliveryController.UpsertDeliveryTrackingRequest;
import com.flowerchain.identity.web.AdminIdentityController.CreateStaffRequest;
import com.flowerchain.inventory.web.InventoryController.CreateGoodsReceiptRequest;
import com.flowerchain.inventory.web.InventoryController.CreateStockAdjustmentRequest;
import com.flowerchain.inventory.web.InventoryController.CreateStockTransferRequest;
import com.flowerchain.inventory.web.InventoryController.DispatchStockTransferRequest;
import com.flowerchain.inventory.web.InventoryController.ReceiveStockTransferRequest;
import com.flowerchain.inventory.web.InventoryController.TransferReceiveLine;
import com.flowerchain.order.web.OrderController.CancelOrderRequest;
import com.flowerchain.order.web.OrderController.OrderItemRequest;
import com.flowerchain.order.web.OrderController.PlaceOrderRequest;
import com.flowerchain.order.web.OrderController.ReassignOrderBranchRequest;
import com.flowerchain.order.web.OrderController.TransitionOrderStatusRequest;
import com.flowerchain.payment.web.PaymentController.CreateRefundRequest;
import com.flowerchain.shared.api.validation.NoBidiControls;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * TEST-042: names, addresses, reasons and notes that contain a text-direction control (U+202A to U+202E, U+2066 to
 * U+2069) are refused with a field error, so staff screens and the audit trail cannot show them reordered (BUG-031,
 * owner answer B27 d: refuse). Right-to-left letters and the plain direction marks are still accepted. FR-002,
 * FR-021, REQ-008. Invisible characters are written as escapes so that every case can be read.
 */
class BidiControlCharactersTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void createValidator() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        factory.close();
    }

    private static <T> Set<String> invalidFields(T request) {
        Set<ConstraintViolation<T>> violations = validator.validate(request);
        return violations.stream().map(v -> v.getPropertyPath().toString()).collect(Collectors.toSet());
    }

    private static CustomerRegisterRequest registerName(String fullName) {
        return new CustomerRegisterRequest("hoa@example.test", "Hoa#2026dev", fullName, "0912345678");
    }

    private static PlaceOrderRequest order(String recipientName, String street, String district, String city) {
        return new PlaceOrderRequest("DELIVERY", null, "COD", recipientName, "0912345678", street, district, city,
                10.7745, 106.7038, null, null, "485000.00", UUID.randomUUID(),
                List.of(new OrderItemRequest(UUID.randomUUID(), 1)));
    }

    /** Every embedding, override and isolate, each inside an ordinary Vietnamese name. */
    @ParameterizedTest
    @ValueSource(strings = {"‪", "‫", "‬", "‭", "‮", "⁦", "⁧", "⁨", "⁩"})
    void test042_eachTextDirectionControlInANameIsRefused(String control) {
        assertThat(invalidFields(registerName("Lê " + control + "Hoa"))).containsExactly("fullName");
        assertThat(invalidFields(registerName(control + "Lê Hoa"))).containsExactly("fullName");
    }

    @Test
    void test042_theReportedOverrideCannotDisguiseANameOrAReason() {
        // "Nguyễn " then U+202E then "gnaH" shows as "Nguyễn Hang" on a screen that honours the override.
        assertThat(invalidFields(registerName("Nguyễn ‮gnaH"))).containsExactly("fullName");
        assertThat(invalidFields(new CancelOrderRequest("Khách ‮ổđ iọg‬ đổi ý"))).containsExactly("reason");
    }

    @ParameterizedTest
    @ValueSource(strings = {"Nguyễn Thị Hoa", "Trần Văn Nam", "Mohammed العلي",
            "דנה Cohen", "Lê‎ Hoa", "Lê‏ Hoa", "Lê؜ Hoa", "Hoa 🌸"})
    void test042_rightToLeftLettersAndPlainDirectionMarksAreAccepted(String fullName) {
        assertThat(invalidFields(registerName(fullName))).isEmpty();
    }

    @Test
    void test042_addressesAndTheRecipientNameOfAnOrderAreChecked() {
        assertThat(invalidFields(order("Lê Hoa", "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh"))).isEmpty();
        assertThat(invalidFields(order("Lê ⁧Hoa", "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh")))
                .containsExactly("recipientName");
        assertThat(invalidFields(order("Lê Hoa", "12 ‮Lê Lợi", "Quận ⁦" + "1", "TP. ‫Hồ Chí Minh")))
                .containsExactlyInAnyOrder("deliveryStreetAddress", "deliveryDistrict", "deliveryCity");
    }

    @Test
    void test042_staffReasonsAndNotesAreChecked() {
        assertThat(invalidFields(new ReassignOrderBranchRequest(UUID.randomUUID(), "Chi nhánh ‮ết hàng")))
                .containsExactly("reason");
        assertThat(invalidFields(new TransitionOrderStatusRequest("PREPARING", "Đã ⁨gói")))
                .containsExactly("note");
        assertThat(invalidFields(new CreateRefundRequest("10000.00", "Hoa ‮bị dập", null)))
                .containsExactly("reason");
        assertThat(invalidFields(new CreateRefundRequest("10000.00", "Hoa bị dập", null))).isEmpty();
    }

    /**
     * Every name, address, reason and note in a request body carries the check. A new field of this kind must be
     * added here and annotated.
     */
    @Test
    void test042_everyNameAddressReasonAndNoteFieldCarriesTheCheck() {
        Map<Class<? extends Record>, List<String>> checked = Map.ofEntries(
                Map.entry(CustomerRegisterRequest.class, List.of("fullName")),
                Map.entry(CreateStaffRequest.class, List.of("fullName")),
                Map.entry(PlaceOrderRequest.class,
                        List.of("recipientName", "deliveryStreetAddress", "deliveryDistrict", "deliveryCity")),
                Map.entry(CancelOrderRequest.class, List.of("reason")),
                Map.entry(TransitionOrderStatusRequest.class, List.of("note")),
                Map.entry(ReassignOrderBranchRequest.class, List.of("reason")),
                Map.entry(UpsertBranchRequest.class, List.of("name", "streetAddress", "district", "city")),
                Map.entry(CreateCategoryRequest.class, List.of("name")),
                Map.entry(UpsertProductRequest.class, List.of("name")),
                Map.entry(CreateGoodsReceiptRequest.class, List.of("supplierName", "note")),
                Map.entry(CreateStockAdjustmentRequest.class, List.of("reasonNote")),
                Map.entry(CreateStockTransferRequest.class, List.of("note")),
                Map.entry(DispatchStockTransferRequest.class, List.of("note")),
                Map.entry(ReceiveStockTransferRequest.class, List.of("note")),
                Map.entry(TransferReceiveLine.class, List.of("discrepancyNote")),
                Map.entry(UpsertDeliveryTrackingRequest.class, List.of("courierName", "handoverNote")),
                Map.entry(CreateRefundRequest.class, List.of("reason")));
        checked.forEach((type, fields) -> {
            List<String> annotated = Arrays.stream(type.getRecordComponents())
                    .filter(component -> component.isAnnotationPresent(NoBidiControls.class))
                    .map(RecordComponent::getName)
                    .toList();
            assertThat(annotated).as(type.getSimpleName()).containsExactlyInAnyOrderElementsOf(fields);
        });
    }
}
