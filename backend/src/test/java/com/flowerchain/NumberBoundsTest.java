package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.branch.web.BranchController.UpsertBranchRequest;
import com.flowerchain.catalog.web.CatalogController.UpsertBranchPriceRequest;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.payment.internal.PaymentRefundRepository;
import com.flowerchain.payment.internal.PaymentRepository;
import com.flowerchain.payment.internal.PaymentWebhookEventRepository;
import com.flowerchain.payment.web.PaymentController.CreateRefundRequest;
import com.flowerchain.shared.api.FlowerChainException;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import jakarta.validation.constraints.DecimalMax;
import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionOperations;

/**
 * TEST-045: amounts and the delivery radius that do not fit their columns are refused with 400 before they are
 * parsed or stored, instead of being parsed digit by digit, rounded, or failing in the database with 500 (BUG-023,
 * BUG-024, BUG-025).
 */
class NumberBoundsTest {

    private static final String AMOUNT_MESSAGE = "must be an amount of at most 17 digits and 2 decimals";

    private static ValidatorFactory factory;
    private static Validator validator;

    private final OrderApi orderApi = mock(OrderApi.class);
    private final PaymentService paymentService = new PaymentService(mock(PaymentRepository.class),
            mock(PaymentWebhookEventRepository.class), mock(PaymentRefundRepository.class), orderApi,
            mock(AuditApi.class), new ObjectMapper().registerModule(new JavaTimeModule()),
            mock(ApplicationEventPublisher.class), Clock.systemUTC(), TransactionOperations.withoutTransaction(),
            randomSecret());

    @BeforeAll
    static void createValidator() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        factory.close();
    }

    /** Made at run time: no webhook secret is written in the repository (BUG-022). */
    private static String randomSecret() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private static String webhook(UUID orderId, String amount) {
        return """
                {"eventId": "evt_%s", "transactionId": "txn_%s", "orderId": "%s", "status": "CAPTURED",
                 "amount": "%s", "currencyCode": "VND", "occurredAt": "2026-12-04T09:00:00Z"}
                """.formatted(orderId, orderId, orderId, amount);
    }

    private WebhookOutcome send(String amount) {
        UUID orderId = UUID.randomUUID();
        String body = webhook(orderId, amount);
        try {
            paymentService.processWebhook("sandbox-hmac", paymentService.computeHmacSignature(body), body);
            return new WebhookOutcome(orderId, null);
        } catch (FlowerChainException refused) {
            return new WebhookOutcome(orderId, refused);
        }
    }

    private record WebhookOutcome(UUID orderId, FlowerChainException error) {}

    /**
     * Exponent forms were parsed in full ("1e999999999" ended in 500, "1e4000000" built a 4-million-digit number), a
     * third decimal was rounded, and full-width digits were read as digits. A correctly signed webhook with any of
     * these is now refused before the order is read.
     */
    @ParameterizedTest
    @ValueSource(strings = {"1e999999999", "1e4000000", "5E5", "500000.005", "-500000", "+500000", "500,000",
            "500000.", ".5", "0x10", "NaN", "123456789012345678", "５００００", "500 000"})
    void test045_aWebhookAmountThatIsNotAPlainAmountIsRefusedBeforeTheOrderIsRead(String amount) {
        long started = System.nanoTime();
        WebhookOutcome outcome = send(amount);
        assertThat(System.nanoTime() - started).as("refused at once, not parsed").isLessThan(2_000_000_000L);
        assertThat(outcome.error()).isNotNull();
        assertThat(outcome.error().getStatus().value()).isEqualTo(400);
        assertThat(outcome.error().getErrorCode()).isEqualTo("INVALID_WEBHOOK_AMOUNT");
        verify(orderApi, never()).lockOrderForPaymentOrThrow(any());
    }

    /** A plain amount of up to 17 digits and 2 decimals, with spaces around it, reaches the order check. */
    @ParameterizedTest
    @ValueSource(strings = {"500000", "500000.5", "500000.50", "0", "12345678901234567.99", " 500000.00 "})
    void test045_aPlainWebhookAmountReachesTheOrderCheck(String amount) {
        when(orderApi.lockOrderForPaymentOrThrow(any())).thenThrow(FlowerChainException.notFound("Order not found."));
        WebhookOutcome outcome = send(amount);
        assertThat(outcome.error()).isNotNull();
        assertThat(outcome.error().getStatus().value()).isEqualTo(404);
        verify(orderApi).lockOrderForPaymentOrThrow(outcome.orderId());
    }

    @ParameterizedTest
    @ValueSource(strings = {"123456789012345678", "123456789012345678.00", "1.005", "1e5", "-1", "1,5", "５００"})
    void test045_aBranchPriceOrRefundThatDoesNotFitIsAFieldError(String amount) {
        assertThat(messages(validator.validate(new UpsertBranchPriceRequest(amount, true)), "unitPrice"))
                .containsExactly(AMOUNT_MESSAGE);
        assertThat(messages(validator.validate(new CreateRefundRequest(amount, "Khách đổi ý", null)), "refundAmount"))
                .containsExactly(AMOUNT_MESSAGE);
    }

    @ParameterizedTest
    @ValueSource(strings = {"12345678901234567", "12345678901234567.99", "450000", "450000.5", "0"})
    void test045_aBranchPriceOrRefundOfUpTo17DigitsIsAccepted(String amount) {
        assertThat(validator.validate(new UpsertBranchPriceRequest(amount, true))).isEmpty();
        assertThat(validator.validate(new CreateRefundRequest(amount, "Khách đổi ý", null))).isEmpty();
    }

    /** The column is numeric(6, 2). The business maximum is not decided, so the column limit is the bound. */
    @Test
    void test045_aDeliveryRadiusAbove9999Point99KmIsAFieldError() {
        for (String radius : new String[] {"10000", "9999.995", "1e6"}) {
            Set<ConstraintViolation<UpsertBranchRequest>> violations = validator.validate(branch(radius));
            assertThat(violations).as(radius).hasSize(1);
            ConstraintViolation<UpsertBranchRequest> violation = violations.iterator().next();
            assertThat(violation.getPropertyPath()).hasToString("maxDeliveryRadiusKm");
            assertThat(violation.getConstraintDescriptor().getAnnotation().annotationType()).isEqualTo(DecimalMax.class);
        }
        for (String radius : new String[] {"9999.99", "15", "0.1"}) {
            assertThat(validator.validate(branch(radius))).as(radius).isEmpty();
        }
    }

    private static UpsertBranchRequest branch(String radius) {
        return new UpsertBranchRequest("Q1", "FlowerChain Quận 1", "Đường Lê Lợi", "Quận 1", "Hồ Chí Minh",
                "028 0000 0000", new BigDecimal("10.77"), new BigDecimal("106.70"), new BigDecimal(radius),
                "08:00-21:00", "ACTIVE");
    }

    private static <T> Set<String> messages(Set<ConstraintViolation<T>> violations, String field) {
        assertThat(violations).allSatisfy(v -> assertThat(v.getPropertyPath()).hasToString(field));
        return violations.stream().map(ConstraintViolation::getMessage).collect(Collectors.toSet());
    }
}
