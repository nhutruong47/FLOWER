package com.flowerchain.payment.application;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.flowerchain.payment.api.PaymentApi.WebhookAckDto;
import com.flowerchain.payment.application.PaymentService.VerifiedGatewayEvent;
import com.flowerchain.payment.internal.PaymentCheckoutSessionEntity;
import com.flowerchain.payment.internal.PaymentCheckoutSessionRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Receives payment notifications from the real gateways (TASK-045) and verifies each one with the provider's
 * documented method before anything else (REQ-009):
 *
 * <ul>
 *   <li>VNPay IPN: HMAC-SHA512 over the sorted, URL-encoded {@code vnp_*} parameters, with the merchant hash
 *       secret, compared with {@code vnp_SecureHash}.</li>
 *   <li>PayOS webhook: HMAC-SHA256 over the sorted {@code key=value} pairs of {@code data}, with the checksum
 *       key, compared with {@code signature}.</li>
 * </ul>
 *
 * <p>The order is found through the server-side checkout session matching the gateway's reference, never from an
 * order id in the notification. Recording then goes through the same idempotent pipeline as every other webhook
 * (REQ-010): unique provider event and transaction ids, a row lock on the order, and stale-event handling.
 */
@Service
public class GatewayNotificationService {

    private static final Logger log = LoggerFactory.getLogger(GatewayNotificationService.class);
    private static final ObjectMapper SORTED_JSON =
            JsonMapper.builder().enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS).build();

    /** VNPay expects HTTP 200 with this body for every IPN; the code tells it whether to retry. */
    public record VnPayIpnAck(@JsonProperty("RspCode") String rspCode, @JsonProperty("Message") String message) {}

    public record PayOsWebhookAck(boolean success, String outcome) {}

    private final PaymentService paymentService;
    private final PaymentCheckoutSessionRepository sessionRepository;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final String vnpayTmnCode;
    private final String vnpayHashSecret;
    private final String payosChecksumKey;

    public GatewayNotificationService(
            PaymentService paymentService,
            PaymentCheckoutSessionRepository sessionRepository,
            ObjectMapper objectMapper,
            Clock clock,
            @Value("${flowerchain.payment.vnpay-tmn-code:}") String vnpayTmnCode,
            @Value("${flowerchain.payment.vnpay-hash-secret:}") String vnpayHashSecret,
            @Value("${flowerchain.payment.payos-checksum-key:}") String payosChecksumKey) {
        this.paymentService = paymentService;
        this.sessionRepository = sessionRepository;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.vnpayTmnCode = vnpayTmnCode == null ? "" : vnpayTmnCode.trim();
        this.vnpayHashSecret = vnpayHashSecret == null ? "" : vnpayHashSecret.trim();
        this.payosChecksumKey = payosChecksumKey == null ? "" : payosChecksumKey.trim();
    }

    // ----------------------------------------------------------------------------------------------- VNPay

    public VnPayIpnAck handleVnPayIpn(Map<String, String> queryParams) {
        if (vnpayHashSecret.isBlank()) {
            log.warn("VNPay IPN received but FLOWERCHAIN_VNPAY_HASH_SECRET is not configured");
            return new VnPayIpnAck("97", "Invalid signature");
        }
        Map<String, String> fields = new TreeMap<>();
        String receivedHash = null;
        for (Map.Entry<String, String> e : queryParams.entrySet()) {
            String key = e.getKey();
            if (key == null || !key.startsWith("vnp_")) {
                continue;
            }
            if ("vnp_SecureHash".equals(key)) {
                receivedHash = e.getValue();
            } else if (!"vnp_SecureHashType".equals(key)) {
                fields.put(key, e.getValue());
            }
        }
        String expectedHash = PaymentCheckoutGatewayService.hmacHex(
                "HmacSHA512", vnpayHashSecret, PaymentCheckoutGatewayService.vnpayCanonicalQuery(fields));
        if (!constantTimeHexEquals(expectedHash, receivedHash)) {
            log.warn("VNPay IPN rejected: invalid signature");
            return new VnPayIpnAck("97", "Invalid signature");
        }

        // The notification must be for this merchant's terminal, not another terminal sharing the secret. Without a
        // configured terminal code nothing is accepted (fail closed, security re-review INFO 6).
        if (vnpayTmnCode.isBlank() || !vnpayTmnCode.equals(fields.get("vnp_TmnCode"))) {
            log.warn("VNPay IPN rejected: terminal code does not match this merchant");
            return new VnPayIpnAck("99", "Invalid request");
        }

        String txnRef = fields.getOrDefault("vnp_TxnRef", "");
        String amountRaw = fields.getOrDefault("vnp_Amount", "");
        String responseCode = fields.getOrDefault("vnp_ResponseCode", "");
        String transactionStatus = fields.getOrDefault("vnp_TransactionStatus", "");
        String transactionNo = fields.getOrDefault("vnp_TransactionNo", "");
        if (!amountRaw.matches("\\d{1,19}") || !responseCode.matches("\\d{2}")
                || !transactionStatus.matches("\\d{2}") || !transactionNo.matches("\\d{0,20}")) {
            return new VnPayIpnAck("99", "Invalid request");
        }

        Optional<PaymentCheckoutSessionEntity> session = findSession("vnpay", txnRef);
        if (session.isEmpty()) {
            return new VnPayIpnAck("01", "Order not found");
        }
        BigDecimal amount = new BigDecimal(amountRaw).movePointLeft(2).setScale(2);
        if (amount.compareTo(session.get().getAmount()) != 0) {
            log.warn("VNPay IPN amount does not match checkout session reference={}", txnRef);
            return new VnPayIpnAck("04", "Invalid amount");
        }

        boolean captured = "00".equals(responseCode) && "00".equals(transactionStatus);
        boolean hasTransactionNo = !transactionNo.isBlank() && !transactionNo.matches("0+");
        if (captured && !hasTransactionNo) {
            return new VnPayIpnAck("99", "Invalid request");
        }
        String transactionId = hasTransactionNo ? transactionNo : "ref-" + txnRef + "-" + responseCode;
        String eventId = "vnpay:" + txnRef + ":" + transactionNo + ":" + responseCode + ":" + transactionStatus;

        try {
            WebhookAckDto ack = paymentService.processVerifiedGatewayEvent(new VerifiedGatewayEvent(
                    "vnpay", eventId, transactionId, session.get().getOrderId(),
                    captured ? "CAPTURED" : "FAILED", amount.toPlainString(), session.get().getCurrencyCode()));
            return switch (ack.outcome()) {
                case "PROCESSED" -> {
                    recordSessionOutcome(session.get(), captured);
                    yield new VnPayIpnAck("00", "Confirm Success");
                }
                case "NEEDS_REFUND" -> {
                    // Money was taken for an order that is already paid or cancelled. The payment service kept it as
                    // a NEEDS_REFUND payment and told the branch; VNPay need not retry.
                    log.warn("VNPay captured a payment for an order already settled; reference={} needs refund",
                            txnRef);
                    yield new VnPayIpnAck("02", "Order already confirmed");
                }
                default -> new VnPayIpnAck("02", "Order already confirmed");
            };
        } catch (FlowerChainException ex) {
            if ("WEBHOOK_AMOUNT_MISMATCH".equals(ex.getErrorCode())) {
                return new VnPayIpnAck("04", "Invalid amount");
            }
            if ("RESOURCE_NOT_FOUND".equals(ex.getErrorCode())) {
                return new VnPayIpnAck("01", "Order not found");
            }
            log.warn("VNPay IPN not recorded: {}", ex.getErrorCode());
            return new VnPayIpnAck("99", "Unknown error");
        }
    }

    // ----------------------------------------------------------------------------------------------- PayOS

    public PayOsWebhookAck handlePayOsWebhook(String rawBody) {
        if (payosChecksumKey.isBlank()) {
            throw FlowerChainException.unauthorized(
                    "WEBHOOK_SIGNATURE_INVALID", "PayOS webhook verification is not configured.");
        }
        JsonNode root;
        try {
            root = rawBody == null || rawBody.isBlank() ? null : objectMapper.readTree(rawBody);
        } catch (Exception ex) {
            root = null;
        }
        if (root == null || !root.path("data").isObject() || !root.path("signature").isTextual()) {
            throw FlowerChainException.unauthorized(
                    "WEBHOOK_SIGNATURE_INVALID", "Missing or invalid PayOS webhook signature.");
        }
        JsonNode data = root.path("data");
        String expected = PaymentCheckoutGatewayService.hmacHex("HmacSHA256", payosChecksumKey, payosSignData(data));
        if (!constantTimeHexEquals(expected, root.path("signature").asText())) {
            throw FlowerChainException.unauthorized(
                    "WEBHOOK_SIGNATURE_INVALID", "PayOS webhook signature verification failed.");
        }

        String orderCode = data.path("orderCode").asText("");
        Optional<PaymentCheckoutSessionEntity> session = findSession("payos", orderCode);
        if (session.isEmpty()) {
            // PayOS sends a signed test notification when the webhook URL is registered; acknowledge it.
            return new PayOsWebhookAck(true, "IGNORED_UNKNOWN_REFERENCE");
        }
        JsonNode amountNode = data.path("amount");
        if (!amountNode.canConvertToExactIntegral() || amountNode.asLong(-1) <= 0) {
            return new PayOsWebhookAck(false, "REJECTED_INVALID_AMOUNT");
        }
        BigDecimal amount = BigDecimal.valueOf(amountNode.asLong()).setScale(2);
        if (amount.compareTo(session.get().getAmount()) != 0) {
            log.warn("PayOS webhook amount does not match checkout session reference={}", orderCode);
            return new PayOsWebhookAck(false, "REJECTED_AMOUNT_MISMATCH");
        }

        String currency = data.path("currency").asText("").trim();
        if (!currency.isBlank() && !currency.equalsIgnoreCase(session.get().getCurrencyCode())) {
            log.warn("PayOS webhook currency does not match checkout session reference={}", orderCode);
            return new PayOsWebhookAck(false, "REJECTED_CURRENCY_MISMATCH");
        }

        // Only the signed data decides the result; the top-level code and desc are outside the signature.
        boolean captured = "00".equals(data.path("code").asText());
        String reference = data.path("reference").asText("").trim();
        String paymentLinkId = data.path("paymentLinkId").asText("").trim();
        String transactionId = !reference.isBlank() ? reference : "plink-" + paymentLinkId;
        // Bounded so that "payos:" + orderCode + ":" + transactionId fits the 128-character event id column.
        if (!transactionId.matches("[A-Za-z0-9._:-]{1,100}") || transactionId.equals("plink-")) {
            return new PayOsWebhookAck(false, "REJECTED_INVALID_REFERENCE");
        }
        String eventId = "payos:" + orderCode + ":" + transactionId;

        try {
            WebhookAckDto ack = paymentService.processVerifiedGatewayEvent(new VerifiedGatewayEvent(
                    "payos", eventId, transactionId, session.get().getOrderId(),
                    captured ? "CAPTURED" : "FAILED", amount.toPlainString(), session.get().getCurrencyCode()));
            if ("PROCESSED".equals(ack.outcome())) {
                recordSessionOutcome(session.get(), captured);
            } else if ("NEEDS_REFUND".equals(ack.outcome())) {
                log.warn("PayOS captured a payment for an order already settled; reference={} needs refund", orderCode);
            }
            return new PayOsWebhookAck(true, ack.outcome());
        } catch (FlowerChainException ex) {
            // A permanent problem: answer 2xx so PayOS stops retrying, and leave a trace for staff.
            log.warn("PayOS webhook not recorded: {}", ex.getErrorCode());
            return new PayOsWebhookAck(false, "REJECTED_" + ex.getErrorCode());
        }
    }

    /**
     * PayOS data signature string: keys sorted alphabetically, {@code key=value} joined by '&', where null becomes
     * an empty string and nested arrays or objects are written as JSON with sorted keys (PayOS documentation).
     */
    static String payosSignData(JsonNode data) {
        List<String> keys = new ArrayList<>();
        for (Iterator<String> it = data.fieldNames(); it.hasNext(); ) {
            keys.add(it.next());
        }
        keys.sort(null);
        StringBuilder sb = new StringBuilder();
        for (String key : keys) {
            JsonNode value = data.get(key);
            String text;
            if (value == null || value.isNull()) {
                text = "";
            } else if (value.isContainerNode()) {
                try {
                    text = SORTED_JSON.writeValueAsString(SORTED_JSON.treeToValue(value, Object.class));
                } catch (Exception ex) {
                    text = value.toString();
                }
            } else {
                text = value.asText();
                if ("null".equals(text) || "undefined".equals(text)) {
                    text = "";
                }
            }
            if (sb.length() > 0) {
                sb.append('&');
            }
            sb.append(key).append('=').append(text);
        }
        return sb.toString();
    }

    // ---------------------------------------------------------------------------------------------- shared

    private Optional<PaymentCheckoutSessionEntity> findSession(String provider, String reference) {
        if (reference == null || !reference.matches("\\d{15}")) {
            return Optional.empty();
        }
        return sessionRepository.findByProviderReference(reference).filter(s -> provider.equals(s.getProvider()));
    }

    private void recordSessionOutcome(PaymentCheckoutSessionEntity session, boolean captured) {
        session.recordOutcome(captured ? "PAID" : "FAILED", Instant.now(clock));
        sessionRepository.save(session);
    }

    static boolean constantTimeHexEquals(String expectedHex, String receivedHex) {
        if (expectedHex == null || receivedHex == null || receivedHex.isBlank()) {
            return false;
        }
        return MessageDigest.isEqual(
                expectedHex.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.US_ASCII),
                receivedHex.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.US_ASCII));
    }
}
