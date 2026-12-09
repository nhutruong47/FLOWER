package com.flowerchain.payment.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.payment.internal.PaymentCheckoutSessionEntity;
import com.flowerchain.payment.internal.PaymentCheckoutSessionRepository;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.OnlinePaymentAvailability;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionOperations;

/**
 * Sends a customer to an online payment gateway (REQ-020, TASK-044/045): VNPay (HMAC-SHA512 signed URL),
 * PayOS (payment link API) or, only when explicitly enabled for development, a sandbox that marks nothing paid.
 *
 * <p>Each redirect records a checkout session with a random 15-digit reference. The gateway echoes the reference
 * back (VNPay {@code vnp_TxnRef}, PayOS {@code orderCode}); {@link GatewayNotificationService} uses it to find the
 * order. The browser's return to the shop proves nothing (REQ-009): only a verified gateway notification does.
 */
@Service
public class PaymentCheckoutGatewayService implements OnlinePaymentAvailability {

    private static final Logger log = LoggerFactory.getLogger(PaymentCheckoutGatewayService.class);
    private static final DateTimeFormatter VNPAY_TIME =
            DateTimeFormatter.ofPattern("yyyyMMddHHmmss").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    private static final Duration SESSION_TTL = Duration.ofMinutes(15);
    static final int MAX_SESSIONS_PER_ORDER = 5;
    /** References are 15 digits: below 2^53 (PayOS orderCode limit) and not guessable. */
    private static final long REFERENCE_MIN = 100_000_000_000_000L;
    private static final long REFERENCE_SPAN = 900_000_000_000_000L;

    public record ProviderOptionDto(String id, String displayName, boolean sandbox) {}

    public record PaymentProvidersDto(List<ProviderOptionDto> providers) {}

    public record CheckoutSessionDto(
            UUID orderId,
            String orderNumber,
            String provider,
            String reference,
            String checkoutUrl,
            String amount,
            String currencyCode,
            Instant expiresAt) {}

    public record PaymentStatusDto(
            String reference,
            String provider,
            String orderNumber,
            String orderStatus,
            String paymentStatus,
            String amount,
            String currencyCode,
            String sessionStatus) {}

    /** Gateway settings, read from FLOWERCHAIN_* environment variables (see backend/.env.example). */
    public record GatewaySettings(
            String vnpayTmnCode,
            String vnpayHashSecret,
            String vnpayPayUrl,
            String returnUrl,
            String payosClientId,
            String payosApiKey,
            String payosChecksumKey,
            String payosApiBaseUrl,
            boolean sandboxCheckoutEnabled) {

        public GatewaySettings {
            vnpayTmnCode = trim(vnpayTmnCode);
            vnpayHashSecret = trim(vnpayHashSecret);
            vnpayPayUrl = trim(vnpayPayUrl);
            returnUrl = trim(returnUrl);
            payosClientId = trim(payosClientId);
            payosApiKey = trim(payosApiKey);
            payosChecksumKey = trim(payosChecksumKey);
            payosApiBaseUrl = trim(payosApiBaseUrl).replaceAll("/+$", "");
        }

        boolean vnpayEnabled() {
            return !vnpayTmnCode.isBlank() && !vnpayHashSecret.isBlank() && !vnpayPayUrl.isBlank();
        }

        boolean payosEnabled() {
            return !payosClientId.isBlank() && !payosApiKey.isBlank() && !payosChecksumKey.isBlank()
                    && !payosApiBaseUrl.isBlank();
        }
    }

    private final OrderApi orderApi;
    private final PaymentCheckoutSessionRepository sessionRepository;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final TransactionOperations transactionOperations;
    private final GatewaySettings settings;
    private final HttpClient httpClient;
    private final SecureRandom random = new SecureRandom();

    @Autowired
    public PaymentCheckoutGatewayService(
            OrderApi orderApi,
            PaymentCheckoutSessionRepository sessionRepository,
            ObjectMapper objectMapper,
            Clock clock,
            TransactionOperations transactionOperations,
            @Value("${flowerchain.payment.vnpay-tmn-code:}") String vnpayTmnCode,
            @Value("${flowerchain.payment.vnpay-hash-secret:}") String vnpayHashSecret,
            // No default (security review of TASK-044, finding #8): production must never send customers to the
            // VNPay sandbox by accident; VNPay stays off until the pay URL is set with the other keys.
            @Value("${flowerchain.payment.vnpay-pay-url:}") String vnpayPayUrl,
            @Value("${flowerchain.payment.vnpay-return-url:http://localhost:5173/payment-status}") String returnUrl,
            @Value("${flowerchain.payment.payos-client-id:}") String payosClientId,
            @Value("${flowerchain.payment.payos-api-key:}") String payosApiKey,
            @Value("${flowerchain.payment.payos-checksum-key:}") String payosChecksumKey,
            @Value("${flowerchain.payment.payos-api-base-url:https://api-merchant.payos.vn}") String payosApiBaseUrl,
            @Value("${flowerchain.payment.sandbox-checkout-enabled:false}") boolean sandboxCheckoutEnabled) {
        this(orderApi, sessionRepository, objectMapper, clock, transactionOperations, new GatewaySettings(
                vnpayTmnCode, vnpayHashSecret, vnpayPayUrl, returnUrl, payosClientId, payosApiKey,
                payosChecksumKey, payosApiBaseUrl, sandboxCheckoutEnabled));
    }

    public PaymentCheckoutGatewayService(
            OrderApi orderApi,
            PaymentCheckoutSessionRepository sessionRepository,
            ObjectMapper objectMapper,
            Clock clock,
            TransactionOperations transactionOperations,
            GatewaySettings settings) {
        this.orderApi = orderApi;
        this.sessionRepository = sessionRepository;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.transactionOperations = transactionOperations;
        this.settings = settings;
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
    }

    public PaymentProvidersDto listProviders() {
        List<ProviderOptionDto> providers = new ArrayList<>();
        if (settings.vnpayEnabled()) {
            providers.add(new ProviderOptionDto("vnpay", "VNPay", settings.vnpayPayUrl().contains("sandbox")));
        }
        if (settings.payosEnabled()) {
            providers.add(new ProviderOptionDto("payos", "PayOS (VietQR)", false));
        }
        if (providers.isEmpty() && settings.sandboxCheckoutEnabled()) {
            providers.add(new ProviderOptionDto("sandbox", "Cổng thử nghiệm (không trừ tiền)", true));
        }
        return new PaymentProvidersDto(List.copyOf(providers));
    }

    @Override
    public boolean isOnlinePaymentAvailable() {
        return !listProviders().providers().isEmpty();
    }

    private static void requirePayable(OrderForPaymentDto order) {
        if (!"ONLINE_GATEWAY".equals(order.paymentMethod())
                || !"PENDING_PAYMENT".equals(order.status())
                || !"UNPAID".equals(order.paymentStatus())) {
            throw FlowerChainException.conflict(
                    "ORDER_NOT_PAYABLE",
                    "Order cannot be paid online",
                    "Order " + order.orderNumber() + " is " + order.status() + " / " + order.paymentStatus()
                            + " and was not placed for online payment awaiting payment.");
        }
    }

    public CheckoutSessionDto createCheckoutSession(UUID customerId, UUID orderId, String providerRaw, String clientIp) {
        String provider = providerRaw == null ? "" : providerRaw.trim().toLowerCase(Locale.ROOT);
        boolean offered = listProviders().providers().stream().anyMatch(p -> p.id().equals(provider));
        if (!offered) {
            throw FlowerChainException.badRequest(
                    "PAYMENT_PROVIDER_UNAVAILABLE", "Payment provider '" + providerRaw + "' is not available.");
        }

        OrderForPaymentDto order = orderApi.getOrderForPaymentOrThrow(orderId);
        if (!order.customerId().equals(customerId)) {
            // 404, not 403: do not confirm that another customer's order exists (API conventions).
            throw FlowerChainException.notFound("Order " + orderId + " not found.");
        }
        requirePayable(order);
        BigDecimal amount = order.totalAmount().setScale(2, RoundingMode.HALF_UP);
        if (amount.signum() <= 0 || amount.stripTrailingZeros().scale() > 0) {
            throw FlowerChainException.conflict(
                    "ORDER_NOT_PAYABLE", "Order cannot be paid online", "Online payment needs a whole VND amount.");
        }

        Instant now = Instant.now(clock);
        Instant expiresAt = now.plus(SESSION_TTL);
        String reference = newReference();
        // Security review of TASK-044, finding #3: every open session is one more way to be charged for the same
        // order. A small cap leaves room for a retry or a change of gateway and stops unbounded redirects. The order
        // row lock makes parallel requests count one after another (re-review finding 2); it is released before the
        // gateway is called.
        transactionOperations.executeWithoutResult(tx -> {
            OrderForPaymentDto locked = orderApi.lockOrderForPaymentOrThrow(order.orderId());
            requirePayable(locked);
            if (sessionRepository.countByOrderId(locked.orderId()) >= MAX_SESSIONS_PER_ORDER) {
                throw FlowerChainException.conflict(
                        "CHECKOUT_SESSION_LIMIT",
                        "Too many payment attempts",
                        "Order " + locked.orderNumber() + " has reached " + MAX_SESSIONS_PER_ORDER
                                + " payment attempts. Contact the shop to complete the payment.");
            }
            sessionRepository.saveAndFlush(new PaymentCheckoutSessionEntity(
                    UUID.randomUUID(), locked.orderId(), provider, reference, amount, locked.currencyCode(),
                    expiresAt, now));
        });

        String checkoutUrl = switch (provider) {
            case "vnpay" -> buildVnPayUrl(order, reference, amount, now, expiresAt, clientIp);
            case "payos" -> callPayOsCheckout(order, reference, amount, expiresAt);
            default -> settings.returnUrl() + "?provider=sandbox&reference=" + reference;
        };
        return new CheckoutSessionDto(
                order.orderId(), order.orderNumber(), provider, reference, checkoutUrl,
                amount.toPlainString(), order.currencyCode(), expiresAt);
    }

    /**
     * Public lookup for the shop's payment-return page. Knowing the random reference is the capability: it is
     * only ever given to the browser that started the payment, and the answer holds no personal data.
     */
    public PaymentStatusDto getPaymentStatus(String referenceRaw) {
        String reference = referenceRaw == null ? "" : referenceRaw.trim();
        if (!reference.matches("\\d{15}")) {
            throw FlowerChainException.notFound("Payment reference not found.");
        }
        PaymentCheckoutSessionEntity session = sessionRepository.findByProviderReference(reference)
                .orElseThrow(() -> FlowerChainException.notFound("Payment reference not found."));
        OrderForPaymentDto order = orderApi.getOrderForPaymentOrThrow(session.getOrderId());
        return new PaymentStatusDto(
                reference,
                session.getProvider(),
                order.orderNumber(),
                order.status(),
                order.paymentStatus(),
                session.getAmount().toPlainString(),
                session.getCurrencyCode(),
                session.getStatus());
    }

    String newReference() {
        for (int attempt = 0; attempt < 5; attempt++) {
            String candidate = Long.toString(REFERENCE_MIN + Math.floorMod(random.nextLong(), REFERENCE_SPAN));
            if (!sessionRepository.existsByProviderReference(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Could not allocate a unique payment reference.");
    }

    String buildVnPayUrl(
            OrderForPaymentDto order, String reference, BigDecimal amount, Instant now, Instant expiresAt, String clientIp) {
        Map<String, String> params = new TreeMap<>();
        params.put("vnp_Version", "2.1.0");
        params.put("vnp_Command", "pay");
        params.put("vnp_TmnCode", settings.vnpayTmnCode());
        params.put("vnp_Amount", amount.movePointRight(2).toBigIntegerExact().toString());
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_TxnRef", reference);
        params.put("vnp_OrderInfo", "Thanh toan don hoa " + order.orderNumber());
        params.put("vnp_OrderType", "other");
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", settings.returnUrl());
        params.put("vnp_IpAddr", (clientIp == null || clientIp.isBlank()) ? "127.0.0.1" : clientIp);
        params.put("vnp_CreateDate", VNPAY_TIME.format(now));
        params.put("vnp_ExpireDate", VNPAY_TIME.format(expiresAt));

        String query = vnpayCanonicalQuery(params);
        String secureHash = hmacHex("HmacSHA512", settings.vnpayHashSecret(), query);
        return settings.vnpayPayUrl() + "?" + query + "&vnp_SecureHash=" + secureHash;
    }

    /** VNPay 2.1.0 hash data and query string: keys sorted, keys and values URL-encoded, joined by '&'. */
    static String vnpayCanonicalQuery(Map<String, String> sortedParams) {
        return sortedParams.entrySet().stream()
                .filter(e -> e.getValue() != null && !e.getValue().isEmpty())
                .map(e -> URLEncoder.encode(e.getKey(), StandardCharsets.US_ASCII) + "="
                        + URLEncoder.encode(e.getValue(), StandardCharsets.US_ASCII))
                .collect(Collectors.joining("&"));
    }

    private String callPayOsCheckout(OrderForPaymentDto order, String reference, BigDecimal amount, Instant expiresAt) {
        long amountVnd = amount.toBigIntegerExact().longValueExact();
        String digits = order.orderNumber().replaceAll("\\D", "");
        // PayOS limits the description to 9 characters for bank accounts not linked through PayOS.
        String description = "FC" + (digits.length() > 7 ? digits.substring(digits.length() - 7) : digits);
        String returnUrl = settings.returnUrl() + "?provider=payos";
        String cancelUrl = settings.returnUrl() + "?provider=payos";
        String signData = "amount=" + amountVnd + "&cancelUrl=" + cancelUrl + "&description=" + description
                + "&orderCode=" + reference + "&returnUrl=" + returnUrl;
        String signature = hmacHex("HmacSHA256", settings.payosChecksumKey(), signData);
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("orderCode", Long.parseLong(reference));
            body.put("amount", amountVnd);
            body.put("description", description);
            body.put("cancelUrl", cancelUrl);
            body.put("returnUrl", returnUrl);
            body.put("expiredAt", expiresAt.getEpochSecond());
            body.put("signature", signature);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(settings.payosApiBaseUrl() + "/v2/payment-requests"))
                    .timeout(Duration.ofSeconds(10))
                    .header("x-client-id", settings.payosClientId())
                    .header("x-api-key", settings.payosApiKey())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            JsonNode root = objectMapper.readTree(response.body());
            String checkoutUrl = root.path("data").path("checkoutUrl").asText("");
            if (response.statusCode() / 100 == 2 && "00".equals(root.path("code").asText()) && !checkoutUrl.isBlank()) {
                return checkoutUrl;
            }
            log.warn("PayOS payment link refused: http={} code={}", response.statusCode(), root.path("code").asText());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("PayOS payment link request interrupted");
        } catch (Exception ex) {
            log.warn("PayOS payment link request failed: {}", ex.getClass().getSimpleName());
        }
        throw gatewayError();
    }

    private static FlowerChainException gatewayError() {
        return new FlowerChainException(
                HttpStatus.BAD_GATEWAY,
                "PAYMENT_GATEWAY_ERROR",
                "Payment gateway unavailable",
                "The payment gateway could not create a payment link. Please try again.");
    }

    static String hmacHex(String algorithm, String secret, String data) {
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
