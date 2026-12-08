package com.flowerchain.payment.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Outbound payment checkout session creator supporting VNPay (HMAC-SHA512), PayOS VietQR, and Sandbox fallback.
 */
@Service
public class PaymentCheckoutGatewayService {

    private static final DateTimeFormatter VNPAY_TIME =
            DateTimeFormatter.ofPattern("yyyyMMddHHmmss").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    public record CheckoutSessionDto(
            UUID orderId,
            String orderNumber,
            String provider,
            String checkoutUrl,
            String amount,
            String currencyCode,
            Instant expiresAt) {}

    private final OrderApi orderApi;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final String vnpayTmnCode;
    private final String vnpayHashSecret;
    private final String vnpayReturnUrl;
    private final String payosClientId;
    private final String payosApiKey;
    private final String payosChecksumKey;
    private final HttpClient httpClient;

    public PaymentCheckoutGatewayService(
            OrderApi orderApi,
            ObjectMapper objectMapper,
            Clock clock,
            @Value("${flowerchain.payment.vnpay-tmn-code:}") String vnpayTmnCode,
            @Value("${flowerchain.payment.vnpay-hash-secret:}") String vnpayHashSecret,
            @Value("${flowerchain.payment.vnpay-return-url:http://localhost:5173/payment-status}") String vnpayReturnUrl,
            @Value("${flowerchain.payment.payos-client-id:}") String payosClientId,
            @Value("${flowerchain.payment.payos-api-key:}") String payosApiKey,
            @Value("${flowerchain.payment.payos-checksum-key:}") String payosChecksumKey) {
        this.orderApi = orderApi;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.vnpayTmnCode = trim(vnpayTmnCode);
        this.vnpayHashSecret = trim(vnpayHashSecret);
        this.vnpayReturnUrl = trim(vnpayReturnUrl);
        this.payosClientId = trim(payosClientId);
        this.payosApiKey = trim(payosApiKey);
        this.payosChecksumKey = trim(payosChecksumKey);
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
    }

    public CheckoutSessionDto createCheckoutSession(UUID customerId, UUID orderId, String providerRaw, String clientIp) {
        OrderForPaymentDto order = orderApi.getOrderForPaymentOrThrow(orderId);
        if (!order.customerId().equals(customerId)) {
            throw FlowerChainException.notFound("Order " + orderId + " not found.");
        }
        if ("PAID".equals(order.paymentStatus()) || "CANCELLED".equals(order.status())) {
            throw FlowerChainException.conflict(
                    "ORDER_NOT_PAYABLE",
                    "Order cannot be paid",
                    "Order " + order.orderNumber() + " is already " + order.paymentStatus() + " / " + order.status() + ".");
        }

        String provider = providerRaw == null ? "sandbox" : providerRaw.trim().toLowerCase(Locale.ROOT);
        Instant now = Instant.now(clock);
        Instant expiresAt = now.plus(Duration.ofMinutes(15));

        if ("vnpay".equals(provider) && !vnpayTmnCode.isBlank() && !vnpayHashSecret.isBlank()) {
            String url = buildVnPayUrl(order, now, expiresAt, clientIp);
            return new CheckoutSessionDto(
                    order.orderId(), order.orderNumber(), "vnpay", url, order.totalAmount().toPlainString(), order.currencyCode(), expiresAt);
        }

        if ("payos".equals(provider) && !payosClientId.isBlank() && !payosApiKey.isBlank() && !payosChecksumKey.isBlank()) {
            String url = callPayOsCheckout(order);
            return new CheckoutSessionDto(
                    order.orderId(), order.orderNumber(), "payos", url, order.totalAmount().toPlainString(), order.currencyCode(), expiresAt);
        }

        String sandboxUrl = vnpayReturnUrl + "?orderId=" + order.orderId() + "&provider=sandbox-hmac";
        return new CheckoutSessionDto(
                order.orderId(), order.orderNumber(), "sandbox-hmac", sandboxUrl, order.totalAmount().toPlainString(), order.currencyCode(), expiresAt);
    }

    String buildVnPayUrl(OrderForPaymentDto order, Instant now, Instant expiresAt, String clientIp) {
        long amountVndTimes100 = order.totalAmount().multiply(BigDecimal.valueOf(100)).longValueExact();
        Map<String, String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", vnpayTmnCode);
        params.put("vnp_Amount", String.valueOf(amountVndTimes100));
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", order.orderNumber());
        params.put("vnp_OrderInfo", "Thanh toan don hoa " + order.orderNumber());
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", vnpayReturnUrl);
        params.put("vnp_IpAddr", (clientIp == null || clientIp.isBlank()) ? "127.0.0.1" : clientIp);
        params.put("vnp_CreateDate", VNPAY_TIME.format(now));
        params.put("vnp_ExpireDate", VNPAY_TIME.format(expiresAt));

        String query = params.entrySet().stream()
                .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8) + "="
                        + URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8))
                .collect(Collectors.joining("&"));
        String secureHash = hmacHex("HmacSHA512", vnpayHashSecret, query);
        return "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?" + query + "&vnp_SecureHash=" + secureHash;
    }

    private String callPayOsCheckout(OrderForPaymentDto order) {
        try {
            long orderCode = Math.abs(order.orderId().getMostSignificantBits() % 900_000_000L) + 100_000L;
            long amount = order.totalAmount().longValue();
            String description = "Hoa " + order.orderNumber();
            String cancelUrl = vnpayReturnUrl + "?cancelled=1&orderId=" + order.orderId();
            String returnUrl = vnpayReturnUrl + "?orderId=" + order.orderId();
            String signData = "amount=" + amount + "&cancelUrl=" + cancelUrl + "&description=" + description
                    + "&orderCode=" + orderCode + "&returnUrl=" + returnUrl;
            String signature = hmacHex("HmacSHA256", payosChecksumKey, signData);

            String body = objectMapper.writeValueAsString(Map.of(
                    "orderCode", orderCode,
                    "amount", amount,
                    "description", description,
                    "cancelUrl", cancelUrl,
                    "returnUrl", returnUrl,
                    "signature", signature));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api-merchant.payos.vn/v2/payment-requests"))
                    .timeout(Duration.ofSeconds(10))
                    .header("x-client-id", payosClientId)
                    .header("x-api-key", payosApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            JsonNode root = objectMapper.readTree(response.body());
            String checkoutUrl = root.path("data").path("checkoutUrl").asText("");
            if (response.statusCode() >= 200 && response.statusCode() < 300 && !checkoutUrl.isBlank()) {
                return checkoutUrl;
            }
            throw FlowerChainException.badRequest("PAYMENT_GATEWAY_ERROR", "PayOS could not create checkout link.");
        } catch (FlowerChainException ex) {
            throw ex;
        } catch (Exception ex) {
            throw FlowerChainException.badRequest("PAYMENT_GATEWAY_ERROR", "Payment gateway request failed: " + ex.getMessage());
        }
    }

    private static String hmacHex(String algorithm, String secret, String data) {
        try {
            Mac mac = Mac.getInstance(algorithm);
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), algorithm));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC calculation failed", ex);
        }
    }

    private static String trim(String v) {
        return v == null ? "" : v.trim();
    }
}
