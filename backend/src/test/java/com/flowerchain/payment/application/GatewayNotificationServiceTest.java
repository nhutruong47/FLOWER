package com.flowerchain.payment.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.flowerchain.payment.api.PaymentApi.WebhookAckDto;
import com.flowerchain.payment.application.PaymentService.VerifiedGatewayEvent;
import com.flowerchain.payment.internal.PaymentCheckoutSessionEntity;
import com.flowerchain.payment.internal.PaymentCheckoutSessionRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * TEST-050..TEST-055: gateway notifications are verified with each provider's documented signature method before
 * anything is recorded (REQ-009), and are recorded through the idempotent pipeline exactly once (REQ-010).
 * The signature vectors were computed independently with Python's hmac/urllib, not with the code under test.
 */
class GatewayNotificationServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-09T03:30:00Z");
    private static final String VNPAY_SECRET = "secret-key-vnpay";
    private static final String PAYOS_KEY = "test-checksum-key";
    private static final String REFERENCE = "123456789012345";

    /** Python: hmac.new(b"secret-key-vnpay", hashData, sha512) over the sorted, quote_plus-encoded fields. */
    private static final String VNPAY_VECTOR_HASH =
            "4f9a1f21fa1f2c73dd59391fb3b8024708977ab2d680f859961a9840167716d0"
                    + "e22b84bca0f94a5165acbb99e6d02a9eebb1e9d6c06879dbf155c7aa954bccb4";
    /** Python: hmac.new(b"test-checksum-key", signData, sha256) for the PayOS data object below. */
    private static final String PAYOS_VECTOR_SIGNATURE =
            "697d62010ab49ec34df6c1d65c64024b031f7056e1965600685d44981c4acd62";

    private final PaymentService paymentService = mock(PaymentService.class);
    private final PaymentCheckoutSessionRepository sessions = mock(PaymentCheckoutSessionRepository.class);
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final UUID orderId = UUID.randomUUID();
    private GatewayNotificationService service;
    private PaymentCheckoutSessionEntity vnpaySession;

    @BeforeEach
    void setUp() {
        service = new GatewayNotificationService(
                paymentService, sessions, objectMapper, Clock.fixed(NOW, ZoneOffset.UTC), "TMN001", VNPAY_SECRET,
                PAYOS_KEY);
        vnpaySession = new PaymentCheckoutSessionEntity(
                UUID.randomUUID(), orderId, "vnpay", REFERENCE, new BigDecimal("450000.00"), "VND",
                NOW.plusSeconds(900), NOW);
    }

    private static Map<String, String> vnpayVectorFields() {
        Map<String, String> fields = new HashMap<>();
        fields.put("vnp_Amount", "45000000");
        fields.put("vnp_BankCode", "NCB");
        fields.put("vnp_OrderInfo", "Thanh toan don hoa ORD-000123");
        fields.put("vnp_ResponseCode", "00");
        fields.put("vnp_TmnCode", "TMN001");
        fields.put("vnp_TransactionNo", "14226112");
        fields.put("vnp_TransactionStatus", "00");
        fields.put("vnp_TxnRef", REFERENCE);
        fields.put("vnp_PayDate", "20261209103000");
        return fields;
    }

    private static Map<String, String> signedVnPay(Map<String, String> fields) {
        Map<String, String> params = new HashMap<>(fields);
        params.put("vnp_SecureHash", PaymentCheckoutGatewayService.hmacHex(
                "HmacSHA512", VNPAY_SECRET,
                PaymentCheckoutGatewayService.vnpayCanonicalQuery(new java.util.TreeMap<>(fields))));
        params.put("vnp_SecureHashType", "HmacSHA512");
        return params;
    }

    @Test
    void test050_vnpayHashDataMatchesIndependentVector() {
        String hashData = PaymentCheckoutGatewayService.vnpayCanonicalQuery(new java.util.TreeMap<>(vnpayVectorFields()));
        assertThat(hashData).isEqualTo("vnp_Amount=45000000&vnp_BankCode=NCB"
                + "&vnp_OrderInfo=Thanh+toan+don+hoa+ORD-000123&vnp_PayDate=20261209103000&vnp_ResponseCode=00"
                + "&vnp_TmnCode=TMN001&vnp_TransactionNo=14226112&vnp_TransactionStatus=00&vnp_TxnRef=" + REFERENCE);
        assertThat(PaymentCheckoutGatewayService.hmacHex("HmacSHA512", VNPAY_SECRET, hashData))
                .isEqualTo(VNPAY_VECTOR_HASH);
    }

    @Test
    void test051_validVnPayIpnRecordsCaptureForTheSessionOrderAndMarksSessionPaid() {
        when(sessions.findByProviderReference(REFERENCE)).thenReturn(Optional.of(vnpaySession));
        when(paymentService.processVerifiedGatewayEvent(any()))
                .thenReturn(new WebhookAckDto("evt", "PROCESSED"));
        Map<String, String> params = new HashMap<>(vnpayVectorFields());
        params.put("vnp_SecureHash", VNPAY_VECTOR_HASH.toUpperCase());
        params.put("vnp_SecureHashType", "HmacSHA512");

        var ack = service.handleVnPayIpn(params);

        assertThat(ack.rspCode()).isEqualTo("00");
        ArgumentCaptor<VerifiedGatewayEvent> event = ArgumentCaptor.forClass(VerifiedGatewayEvent.class);
        verify(paymentService).processVerifiedGatewayEvent(event.capture());
        assertThat(event.getValue().provider()).isEqualTo("vnpay");
        assertThat(event.getValue().orderId()).isEqualTo(orderId);
        assertThat(event.getValue().status()).isEqualTo("CAPTURED");
        assertThat(event.getValue().transactionId()).isEqualTo("14226112");
        assertThat(event.getValue().amount()).isEqualTo("450000.00");
        assertThat(vnpaySession.getStatus()).isEqualTo("PAID");
    }

    @Test
    void test052_forgedOrTamperedVnPayIpnIsRejectedBeforeAnyLookup() {
        Map<String, String> forged = new HashMap<>(vnpayVectorFields());
        forged.put("vnp_SecureHash", "00".repeat(64));
        assertThat(service.handleVnPayIpn(forged).rspCode()).isEqualTo("97");

        Map<String, String> tampered = signedVnPay(vnpayVectorFields());
        tampered.put("vnp_Amount", "100");
        assertThat(service.handleVnPayIpn(tampered).rspCode()).isEqualTo("97");

        Map<String, String> unsigned = new HashMap<>(vnpayVectorFields());
        assertThat(service.handleVnPayIpn(unsigned).rspCode()).isEqualTo("97");

        verify(sessions, never()).findByProviderReference(any());
        verify(paymentService, never()).processVerifiedGatewayEvent(any());
    }

    @Test
    void test053_vnpayIpnUnknownReferenceWrongAmountDuplicateAndFailure() {
        // Unknown reference -> 01
        when(sessions.findByProviderReference(REFERENCE)).thenReturn(Optional.empty());
        assertThat(service.handleVnPayIpn(signedVnPay(vnpayVectorFields())).rspCode()).isEqualTo("01");

        // Signed by VNPay but the amount differs from what the shop asked for -> 04, nothing recorded
        when(sessions.findByProviderReference(REFERENCE)).thenReturn(Optional.of(vnpaySession));
        Map<String, String> wrongAmount = vnpayVectorFields();
        wrongAmount.put("vnp_Amount", "100000");
        assertThat(service.handleVnPayIpn(signedVnPay(wrongAmount)).rspCode()).isEqualTo("04");
        verify(paymentService, never()).processVerifiedGatewayEvent(any());

        // Retry of an event already recorded -> 02 (VNPay stops retrying)
        when(paymentService.processVerifiedGatewayEvent(any()))
                .thenReturn(new WebhookAckDto("evt", "ALREADY_PROCESSED_IDEMPOTENT"));
        assertThat(service.handleVnPayIpn(signedVnPay(vnpayVectorFields())).rspCode()).isEqualTo("02");

        // Customer cancelled at VNPay (24, no transaction number) -> recorded as FAILED under the session reference
        when(paymentService.processVerifiedGatewayEvent(any())).thenReturn(new WebhookAckDto("evt", "PROCESSED"));
        Map<String, String> cancelled = vnpayVectorFields();
        cancelled.put("vnp_ResponseCode", "24");
        cancelled.put("vnp_TransactionStatus", "02");
        cancelled.put("vnp_TransactionNo", "0");
        assertThat(service.handleVnPayIpn(signedVnPay(cancelled)).rspCode()).isEqualTo("00");
        ArgumentCaptor<VerifiedGatewayEvent> event = ArgumentCaptor.forClass(VerifiedGatewayEvent.class);
        verify(paymentService, org.mockito.Mockito.times(2)).processVerifiedGatewayEvent(event.capture());
        assertThat(event.getValue().status()).isEqualTo("FAILED");
        assertThat(event.getValue().transactionId()).isEqualTo("ref-" + REFERENCE + "-24");
        assertThat(vnpaySession.getStatus()).isEqualTo("FAILED");
    }

    private ObjectNode payosData() {
        ObjectNode data = objectMapper.createObjectNode();
        data.put("orderCode", Long.parseLong(REFERENCE));
        data.put("amount", 450000);
        data.put("description", "FC0000123");
        data.put("accountNumber", "12345678");
        data.put("reference", "TF230204212323");
        data.put("transactionDateTime", "2026-12-09 10:30:00");
        data.put("currency", "VND");
        data.put("paymentLinkId", "124c33293c43417ab7879e14c8d9eb18");
        data.put("code", "00");
        data.put("desc", "Thành công");
        data.put("counterAccountBankId", "");
        data.put("counterAccountBankName", "");
        data.putNull("counterAccountName");
        data.put("counterAccountNumber", "");
        data.put("virtualAccountName", "");
        data.put("virtualAccountNumber", "");
        return data;
    }

    private String payosBody(ObjectNode data, String signature) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("code", "00");
        body.put("desc", "success");
        body.put("success", true);
        body.put("data", data);
        body.put("signature", signature);
        return objectMapper.writeValueAsString(body);
    }

    @Test
    void test054_payosSignatureMatchesIndependentVectorAndValidWebhookIsRecorded() throws Exception {
        assertThat(PaymentCheckoutGatewayService.hmacHex(
                "HmacSHA256", PAYOS_KEY, GatewayNotificationService.payosSignData(payosData())))
                .isEqualTo(PAYOS_VECTOR_SIGNATURE);

        PaymentCheckoutSessionEntity payosSession = new PaymentCheckoutSessionEntity(
                UUID.randomUUID(), orderId, "payos", REFERENCE, new BigDecimal("450000.00"), "VND",
                NOW.plusSeconds(900), NOW);
        when(sessions.findByProviderReference(REFERENCE)).thenReturn(Optional.of(payosSession));
        when(paymentService.processVerifiedGatewayEvent(any())).thenReturn(new WebhookAckDto("evt", "PROCESSED"));

        var ack = service.handlePayOsWebhook(payosBody(payosData(), PAYOS_VECTOR_SIGNATURE));

        assertThat(ack.success()).isTrue();
        assertThat(ack.outcome()).isEqualTo("PROCESSED");
        ArgumentCaptor<VerifiedGatewayEvent> event = ArgumentCaptor.forClass(VerifiedGatewayEvent.class);
        verify(paymentService).processVerifiedGatewayEvent(event.capture());
        assertThat(event.getValue().provider()).isEqualTo("payos");
        assertThat(event.getValue().orderId()).isEqualTo(orderId);
        assertThat(event.getValue().status()).isEqualTo("CAPTURED");
        assertThat(event.getValue().transactionId()).isEqualTo("TF230204212323");
        assertThat(payosSession.getStatus()).isEqualTo("PAID");
    }

    @Test
    void test055_forgedPayosWebhookIsRejectedAndUnknownTestReferenceIsAcknowledged() throws Exception {
        ObjectNode tampered = payosData();
        tampered.put("amount", 1000);
        assertThatThrownBy(() -> service.handlePayOsWebhook(payosBody(tampered, PAYOS_VECTOR_SIGNATURE)))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("WEBHOOK_SIGNATURE_INVALID"));
        assertThatThrownBy(() -> service.handlePayOsWebhook("{\"data\":{}}"))
                .isInstanceOf(FlowerChainException.class);
        verify(sessions, never()).findByProviderReference(any());

        // PayOS's signed test notification when the webhook URL is registered (orderCode 123): 2xx, nothing recorded.
        ObjectNode probe = payosData();
        probe.put("orderCode", 123);
        String probeSignature = PaymentCheckoutGatewayService.hmacHex(
                "HmacSHA256", PAYOS_KEY, GatewayNotificationService.payosSignData(probe));
        var ack = service.handlePayOsWebhook(payosBody(probe, probeSignature));
        assertThat(ack.success()).isTrue();
        assertThat(ack.outcome()).isEqualTo("IGNORED_UNKNOWN_REFERENCE");
        verify(paymentService, never()).processVerifiedGatewayEvent(any());
    }

    @Test
    void test064_vnpayIpnForAnotherTerminalIsRejectedAndLateCaptureIsAcknowledgedAsNeedsRefund() {
        when(sessions.findByProviderReference(REFERENCE)).thenReturn(Optional.of(vnpaySession));

        Map<String, String> otherTerminal = vnpayVectorFields();
        otherTerminal.put("vnp_TmnCode", "OTHER01");
        assertThat(service.handleVnPayIpn(signedVnPay(otherTerminal)).rspCode()).isEqualTo("99");
        // No terminal code configured: nothing is accepted, even with a valid hash (fail closed).
        GatewayNotificationService noTerminal = new GatewayNotificationService(
                paymentService, sessions, objectMapper, Clock.fixed(NOW, ZoneOffset.UTC), "", VNPAY_SECRET, PAYOS_KEY);
        assertThat(noTerminal.handleVnPayIpn(signedVnPay(vnpayVectorFields())).rspCode()).isEqualTo("99");
        verify(paymentService, never()).processVerifiedGatewayEvent(any());

        // The payment service kept a capture for an already settled order as NEEDS_REFUND: VNPay must not retry,
        // and the session is not shown as paid.
        when(paymentService.processVerifiedGatewayEvent(any())).thenReturn(new WebhookAckDto("evt", "NEEDS_REFUND"));
        assertThat(service.handleVnPayIpn(signedVnPay(vnpayVectorFields())).rspCode()).isEqualTo("02");
        assertThat(vnpaySession.getStatus()).isEqualTo("OPEN");
    }

    @Test
    void test064_payosResultComesFromSignedDataAndCurrencyAndReferenceAreChecked() throws Exception {
        PaymentCheckoutSessionEntity payosSession = new PaymentCheckoutSessionEntity(
                UUID.randomUUID(), orderId, "payos", REFERENCE, new BigDecimal("450000.00"), "VND",
                NOW.plusSeconds(900), NOW);
        when(sessions.findByProviderReference(REFERENCE)).thenReturn(Optional.of(payosSession));
        when(paymentService.processVerifiedGatewayEvent(any())).thenReturn(new WebhookAckDto("evt", "PROCESSED"));

        // Wrong currency in the signed data: refused, nothing recorded.
        ObjectNode usd = payosData();
        usd.put("currency", "USD");
        var usdAck = service.handlePayOsWebhook(payosBody(usd, sign(usd)));
        assertThat(usdAck.success()).isFalse();
        assertThat(usdAck.outcome()).isEqualTo("REJECTED_CURRENCY_MISMATCH");

        // A reference too long for the event id column, or with unexpected characters: refused.
        ObjectNode longRef = payosData();
        longRef.put("reference", "R".repeat(101));
        assertThat(service.handlePayOsWebhook(payosBody(longRef, sign(longRef))).outcome())
                .isEqualTo("REJECTED_INVALID_REFERENCE");
        ObjectNode oddRef = payosData();
        oddRef.put("reference", "TF 1/2");
        assertThat(service.handlePayOsWebhook(payosBody(oddRef, sign(oddRef))).outcome())
                .isEqualTo("REJECTED_INVALID_REFERENCE");
        verify(paymentService, never()).processVerifiedGatewayEvent(any());

        // The unsigned top-level code says success but the signed data says failure: recorded as FAILED.
        ObjectNode failed = payosData();
        failed.put("code", "01");
        var ack = service.handlePayOsWebhook(payosBody(failed, sign(failed)));
        assertThat(ack.success()).isTrue();
        ArgumentCaptor<VerifiedGatewayEvent> event = ArgumentCaptor.forClass(VerifiedGatewayEvent.class);
        verify(paymentService).processVerifiedGatewayEvent(event.capture());
        assertThat(event.getValue().status()).isEqualTo("FAILED");
        assertThat(event.getValue().eventId().length()).isLessThanOrEqualTo(128);
    }

    private static String sign(ObjectNode data) {
        return PaymentCheckoutGatewayService.hmacHex(
                "HmacSHA256", PAYOS_KEY, GatewayNotificationService.payosSignData(data));
    }
}
