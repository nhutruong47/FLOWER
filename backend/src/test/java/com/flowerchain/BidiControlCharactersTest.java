package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;

import com.flowerchain.customer.web.StorefrontCustomerController.CustomerLoginRequest;
import com.flowerchain.customer.web.StorefrontCustomerController.CustomerRegisterRequest;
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
import jakarta.validation.Valid;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.Pattern;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Parameter;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.RecordComponent;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * TEST-042: names, addresses, reasons and notes that contain a text-direction control (U+202A to U+202E, U+2066 to
 * U+2069) are refused with a field error, so staff screens and the audit trail cannot show them reordered (BUG-031,
 * owner answer B27 d: refuse). After the security review the same holds for every other text field of a request
 * body (emails, phone numbers, references, descriptions), except passwords. Right-to-left letters and the plain
 * direction marks are still accepted. FR-002, FR-021, REQ-008. Invisible characters are written as escapes or built
 * from their code point, so that every case can be read.
 */
class BidiControlCharactersTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    /** U+202E, the right-to-left override of the bug report. */
    private static final String RLO = String.valueOf((char) 0x202E);
    private static final String REFUSED = "must not contain text-direction control characters";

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

    private static <T> Set<String> messages(T request) {
        return validator.validate(request).stream()
                .map(v -> v.getPropertyPath() + ": " + v.getMessage())
                .collect(Collectors.toSet());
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
    @ValueSource(strings = {"\u202A", "\u202B", "\u202C", "\u202D", "\u202E", "\u2066", "\u2067", "\u2068", "\u2069"})
    void test042_eachTextDirectionControlInANameIsRefused(String control) {
        assertThat(invalidFields(registerName("Lê " + control + "Hoa"))).containsExactly("fullName");
        assertThat(invalidFields(registerName(control + "Lê Hoa"))).containsExactly("fullName");
    }

    @Test
    void test042_theReportedOverrideCannotDisguiseANameOrAReason() {
        // "Nguyễn " then U+202E then "gnaH" shows as "Nguyễn Hang" on a screen that honours the override.
        assertThat(invalidFields(registerName("Nguyễn \u202EgnaH"))).containsExactly("fullName");
        assertThat(invalidFields(new CancelOrderRequest("Khách \u202Eổđ iọg\u202C đổi ý"))).containsExactly("reason");
    }

    @ParameterizedTest
    @ValueSource(strings = {"Nguyễn Thị Hoa", "Trần Văn Nam", "Mohammed \u0627\u0644\u0639\u0644\u064A",
            "\u05D3\u05E0\u05D4 Cohen", "Lê\u200E Hoa", "Lê\u200F Hoa", "Lê\u061C Hoa", "Hoa 🌸"})
    void test042_rightToLeftLettersAndPlainDirectionMarksAreAccepted(String fullName) {
        assertThat(invalidFields(registerName(fullName))).isEmpty();
    }

    @Test
    void test042_addressesAndTheRecipientNameOfAnOrderAreChecked() {
        assertThat(invalidFields(order("Lê Hoa", "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh"))).isEmpty();
        assertThat(invalidFields(order("Lê \u2067Hoa", "12 Lê Lợi", "Quận 1", "TP. Hồ Chí Minh")))
                .containsExactly("recipientName");
        assertThat(invalidFields(order("Lê Hoa", "12 \u202ELê Lợi", "Quận \u2066" + "1", "TP. \u202BHồ Chí Minh")))
                .containsExactlyInAnyOrder("deliveryStreetAddress", "deliveryDistrict", "deliveryCity");
    }

    @Test
    void test042_staffReasonsAndNotesAreChecked() {
        assertThat(invalidFields(new ReassignOrderBranchRequest(UUID.randomUUID(), "Chi nhánh \u202Eết hàng")))
                .containsExactly("reason");
        assertThat(invalidFields(new TransitionOrderStatusRequest("PREPARING", "Đã \u2068gói")))
                .containsExactly("note");
        assertThat(invalidFields(new CreateRefundRequest("10000.00", "Hoa \u202Ebị dập", null)))
                .containsExactly("reason");
        assertThat(invalidFields(new CreateRefundRequest("10000.00", "Hoa bị dập", null))).isEmpty();
    }

    @Test
    void test042_emailsPhoneNumbersAndOtherTextAreCheckedToo() {
        assertThat(messages(new CustomerLoginRequest("a" + RLO + "x@example.test", "Hoa#2026dev")))
                .contains("email: " + REFUSED);
        assertThat(messages(new CustomerRegisterRequest("hoa@example.test", "Hoa#2026dev", "Lê Hoa", RLO + "0912345678")))
                .contains("phone: " + REFUSED);
        assertThat(messages(new CreateRefundRequest("10000.00", "Hoa bị dập", "VNP-" + RLO + "123")))
                .contains("externalRefundRef: " + REFUSED);
    }

    @Test
    void test042_aNoteInsideATransferLineIsReportedWithItsPath() {
        ReceiveStockTransferRequest receive = new ReceiveStockTransferRequest("Nhận đủ",
                List.of(new TransferReceiveLine(UUID.randomUUID(), 3, "Dập " + RLO + "cành")));
        assertThat(messages(receive)).containsExactly("lines[0].discrepancyNote: " + REFUSED);
    }

    /**
     * Every text field of every request body carries the check. The request bodies are found from the controllers by
     * reflection, so a new request or a new field cannot be missed. Exempt: passwords (never shown, and refusing them
     * could lock out an existing account) and fields whose {@code @Pattern} already allows only listed values or
     * digits. Each request body, and each list of records inside one, must also be marked {@code @Valid}, or nothing
     * in it is checked.
     */
    @Test
    void test042_everyTextFieldOfEveryRequestBodyCarriesTheCheck() throws Exception {
        ClassPathScanningCandidateComponentProvider scanner = new ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new AnnotationTypeFilter(RestController.class));
        Set<Class<?>> bodies = new LinkedHashSet<>();
        List<String> problems = new ArrayList<>();
        for (BeanDefinition controller : scanner.findCandidateComponents("com.flowerchain")) {
            for (Method method : Class.forName(controller.getBeanClassName()).getDeclaredMethods()) {
                for (Parameter parameter : method.getParameters()) {
                    if (parameter.isAnnotationPresent(RequestBody.class) && parameter.getType().isRecord()) {
                        if (!parameter.isAnnotationPresent(Valid.class)) {
                            problems.add(method.getName() + ": request body without @Valid");
                        }
                        collectRecords(parameter.getType(), bodies, problems);
                    }
                }
            }
        }
        List<String> checked = new ArrayList<>();
        for (Class<?> body : bodies) {
            for (RecordComponent component : body.getRecordComponents()) {
                if (component.getType() != String.class) {
                    continue;
                }
                Field field = body.getDeclaredField(component.getName());
                String name = body.getSimpleName() + "." + component.getName();
                boolean exempt = component.getName().toLowerCase(Locale.ROOT).contains("password")
                        || field.isAnnotationPresent(Pattern.class);
                if (field.isAnnotationPresent(NoBidiControls.class)) {
                    checked.add(name);
                } else if (!exempt) {
                    problems.add(name + " has no @NoBidiControls");
                }
            }
        }
        assertThat(problems).isEmpty();
        // The scan really found the request bodies; a scan that finds nothing would pass the check above.
        assertThat(checked).contains("CustomerRegisterRequest.fullName", "CustomerLoginRequest.email",
                "PlaceOrderRequest.recipientName", "PlaceOrderRequest.recipientPhone",
                "PlaceOrderRequest.deliveryStreetAddress", "CancelOrderRequest.reason",
                "ReassignOrderBranchRequest.reason", "TransitionOrderStatusRequest.note", "UpsertBranchRequest.name",
                "CreateStockAdjustmentRequest.reasonNote", "TransferReceiveLine.discrepancyNote",
                "UpsertDeliveryTrackingRequest.handoverNote", "CreateRefundRequest.reason");
    }

    /**
     * No backend source file holds one of these characters raw, where it would make the code read differently from
     * what the compiler sees (Trojan Source, CVE-2021-42574). Tests write them as escapes or build them from their
     * code point.
     */
    @Test
    void test042_noSourceFileHoldsARawTextDirectionControl() throws IOException {
        List<String> found;
        try (Stream<Path> files = Files.walk(Path.of("src"))) {
            found = files.filter(Files::isRegularFile)
                    .filter(BidiControlCharactersTest::isTextSource)
                    .filter(BidiControlCharactersTest::holdsRawControl)
                    .map(Path::toString)
                    .toList();
        }
        assertThat(found).isEmpty();
    }

    private static boolean isTextSource(Path file) {
        String name = file.getFileName().toString();
        return name.endsWith(".java") || name.endsWith(".sql") || name.endsWith(".yml") || name.endsWith(".yaml")
                || name.endsWith(".properties") || name.endsWith(".xml");
    }

    private static boolean holdsRawControl(Path file) {
        try {
            return Files.readString(file).chars()
                    .anyMatch(c -> (c >= 0x202A && c <= 0x202E) || (c >= 0x2066 && c <= 0x2069));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Adds {@code type} and every record it holds, alone or in a collection; such a field must be {@code @Valid}. */
    private static void collectRecords(Class<?> type, Set<Class<?>> bodies, List<String> problems)
            throws NoSuchFieldException {
        if (!bodies.add(type)) {
            return;
        }
        for (RecordComponent component : type.getRecordComponents()) {
            Class<?> element = component.getType();
            if (Collection.class.isAssignableFrom(element)
                    && component.getGenericType() instanceof ParameterizedType generic
                    && generic.getActualTypeArguments()[0] instanceof Class<?> argument) {
                element = argument;
            }
            if (element.isRecord()) {
                if (!type.getDeclaredField(component.getName()).isAnnotationPresent(Valid.class)) {
                    problems.add(type.getSimpleName() + "." + component.getName() + " holds records without @Valid");
                }
                collectRecords(element, bodies, problems);
            }
        }
    }
}
