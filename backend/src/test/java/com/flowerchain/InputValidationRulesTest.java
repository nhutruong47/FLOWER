package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;

import com.flowerchain.customer.web.StorefrontCustomerController.CustomerLoginRequest;
import com.flowerchain.customer.web.StorefrontCustomerController.CustomerRegisterRequest;
import com.flowerchain.identity.web.AdminIdentityController.CreateStaffRequest;
import com.flowerchain.order.web.OrderController.CancelOrderRequest;
import com.flowerchain.order.web.OrderController.OrderItemRequest;
import com.flowerchain.order.web.OrderController.PlaceOrderRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.text.Normalizer;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * TEST-035 and TEST-036 (request part): emails fit the 255-character column (BUG-016), trimmed text fields and phone
 * numbers count only visible characters (BUG-018) and new passwords fit bcrypt's 72 bytes (BUG-020). FR-002, FR-003,
 * FR-021. Invisible characters are written as escapes so that every case can be read.
 */
class InputValidationRulesTest {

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
        return violations.stream().map(v -> v.getPropertyPath().toString()).collect(java.util.stream.Collectors.toSet());
    }

    /** A well-formed address of exactly {@code length} characters: a 64-character local part and a long domain. */
    private static String email(int length) {
        int lastLabel = length - 64 - 1 - (63 + 1 + 63 + 1) - 3;
        return "q".repeat(64) + "@" + "a".repeat(63) + "." + "b".repeat(63) + "." + "c".repeat(lastLabel) + ".vn";
    }

    private static CustomerRegisterRequest register(String email, String password, String fullName) {
        return new CustomerRegisterRequest(email, password, fullName, "0912345678");
    }

    private static CustomerRegisterRequest registerName(String fullName) {
        return register("hoa@example.test", "Hoa#2026dev", fullName);
    }

    private static CustomerRegisterRequest registerPassword(String password) {
        return register("hoa@example.test", password, "Nguyễn Thị Hoa");
    }

    @Test
    void test035_anEmailOf255CharactersIsAcceptedAnd256IsRefused() {
        assertThat(email(255)).hasSize(255);
        assertThat(invalidFields(register(email(255), "Hoa#2026dev", "Nguyễn Thị Hoa"))).isEmpty();
        assertThat(invalidFields(register(email(256), "Hoa#2026dev", "Nguyễn Thị Hoa"))).containsExactly("email");
        assertThat(invalidFields(new CustomerLoginRequest(email(256), "Hoa#2026dev"))).containsExactly("email");
        assertThat(invalidFields(new CreateStaffRequest(email(256), "Hoa#2026dev", "Trần Văn Nam", null,
                Set.of("BRANCH_MANAGER"), Set.of()))).containsExactly("email");
    }

    @ParameterizedTest(name = "name \"{0}\" is refused")
    @ValueSource(strings = {" H ", "H", "\u200B\u200B", "H\u200B", "H\u00A0", "\u00A0\u00A0", "H\t", "\uFEFFH",
            "\u3164\u3164", "\u115F\u1160", "\uFFA0H", "\u2800\u2800", "H\u0301", "\u0301\u0302", "H\uFE0F",
            "H\u034F", "\uE000H", "H\uD800", "H\u202E", "H\u2066"})
    void test036_aNameWithFewerThanTwoVisibleCharactersIsRefused(String fullName) {
        assertThat(invalidFields(registerName(fullName))).containsExactly("fullName");
    }

    @ParameterizedTest(name = "name \"{0}\" is accepted")
    @ValueSource(strings = {"Lê", " Lê ", "Nguyễn Thị Hoa", "A B", "🌸🌸", "Đỗ", "e\u0302e\u0302", "李明"})
    void test036_aNameWithTwoOrMoreVisibleCharactersIsAccepted(String fullName) {
        assertThat(invalidFields(registerName(fullName))).isEmpty();
    }

    @Test
    void test036_decomposedVietnameseAndTheLengthLimitStillWork() {
        assertThat(invalidFields(registerName(Normalizer.normalize("Lê", Normalizer.Form.NFD)))).isEmpty();
        assertThat(invalidFields(registerName("H".repeat(150)))).isEmpty();
        assertThat(invalidFields(registerName("H".repeat(151)))).containsExactly("fullName");
    }

    @Test
    void test036_staffNamesRecipientNamesAndCancelReasonsCountVisibleCharacters() {
        assertThat(invalidFields(new CreateStaffRequest("nam@example.test", "Hoa#2026dev", " N ", null,
                Set.of("BRANCH_MANAGER"), Set.of()))).containsExactly("fullName");
        PlaceOrderRequest order = new PlaceOrderRequest("DELIVERY", null, "COD", " H ", "0912345678",
                "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh", 10.7745, 106.7038, null, null, "485000.00",
                UUID.randomUUID(), List.of(new OrderItemRequest(UUID.randomUUID(), 1)));
        assertThat(invalidFields(order)).containsExactly("recipientName");
        assertThat(invalidFields(new CancelOrderRequest(" a b "))).containsExactly("reason");
        assertThat(invalidFields(new CancelOrderRequest("Đổi ý"))).isEmpty();
    }

    @Test
    void test036_phoneNumbersCountVisibleCharactersAndFitTheColumn() {
        assertThat(invalidFields(new CustomerRegisterRequest("hoa@example.test", "Hoa#2026dev", "Lê Hoa", "       1")))
                .containsExactly("phone");
        assertThat(invalidFields(new CustomerRegisterRequest("hoa@example.test", "Hoa#2026dev", "Lê Hoa",
                "\u200B".repeat(8)))).containsExactly("phone");
        assertThat(invalidFields(new CustomerRegisterRequest("hoa@example.test", "Hoa#2026dev", "Lê Hoa",
                "0912 345 678"))).isEmpty();
        PlaceOrderRequest order = new PlaceOrderRequest("DELIVERY", null, "COD", "Lê Hoa", "  12345  ",
                "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh", 10.7745, 106.7038, null, null, "485000.00",
                UUID.randomUUID(), List.of(new OrderItemRequest(UUID.randomUUID(), 1)));
        assertThat(invalidFields(order)).containsExactly("recipientPhone");
        assertThat(invalidFields(new CreateStaffRequest("nam@example.test", "Hoa#2026dev", "Trần Văn Nam",
                "0".repeat(33), Set.of("BRANCH_MANAGER"), Set.of()))).containsExactly("phone");
        assertThat(invalidFields(new CreateStaffRequest("nam@example.test", "Hoa#2026dev", "Trần Văn Nam",
                "0".repeat(32), Set.of("BRANCH_MANAGER"), Set.of()))).isEmpty();
    }

    @Test
    void test036_aNewPasswordMayTakeAtMost72BytesInUtf8() {
        assertThat(invalidFields(registerPassword("a".repeat(72)))).isEmpty();
        assertThat(invalidFields(registerPassword("a".repeat(73)))).containsExactly("password");
        // "ồ" takes 3 bytes: 24 of them are exactly 72 bytes.
        assertThat(invalidFields(registerPassword("ồ".repeat(24)))).isEmpty();
        assertThat(invalidFields(registerPassword("ồ".repeat(25)))).containsExactly("password");
        // "🌸" takes 4 bytes (two UTF-16 units): 18 of them are exactly 72 bytes.
        assertThat(invalidFields(registerPassword("🌸".repeat(18)))).isEmpty();
        assertThat(invalidFields(registerPassword("🌸".repeat(19)))).containsExactly("password");
        assertThat(invalidFields(new CreateStaffRequest("nam@example.test", "a".repeat(73), "Trần Văn Nam", null,
                Set.of("BRANCH_MANAGER"), Set.of()))).containsExactly("password");
    }

    @Test
    void test036_loginStillAcceptsALongPasswordSoExistingAccountsKeepWorking() {
        assertThat(invalidFields(new CustomerLoginRequest("hoa@example.test", "a".repeat(128)))).isEmpty();
    }
}
