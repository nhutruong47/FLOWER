package com.flowerchain.payment.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService.GatewaySettings;
import com.flowerchain.payment.internal.PaymentCheckoutSessionEntity;
import com.flowerchain.payment.internal.PaymentCheckoutSessionRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionOperations;
import org.mockito.ArgumentCaptor;

/** TEST-056..TEST-058: which gateways are offered, who may start a payment, and the public status lookup. */
class PaymentCheckoutGatewayServiceTest {

    private static final Instant NOW = Instant.parse("2026-12-09T03:30:00Z");
    private static final String RETURN_URL = "https://shop.example/payment-status";

    private final OrderApi orderApi = mock(OrderApi.class);
    private final PaymentCheckoutSessionRepository sessions = mock(PaymentCheckoutSessionRepository.class);
    private final UUID customerId = UUID.randomUUID();

    private PaymentCheckoutGatewayService service(String tmn, String secret, boolean sandbox) {
        return new PaymentCheckoutGatewayService(orderApi, sessions, new ObjectMapper(), Clock.fixed(NOW, ZoneOffset.UTC),
                TransactionOperations.withoutTransaction(), new GatewaySettings(tmn, secret, "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html", RETURN_URL,
                        "", "", "", "https://api-merchant.payos.vn", sandbox));
    }

    private UUID order(String status, String paymentStatus, String paymentMethod, UUID owner) {
        UUID id = UUID.randomUUID();
        OrderForPaymentDto dto = new OrderForPaymentDto(
                id, "ORD-000123", owner, UUID.randomUUID(), status, paymentStatus,
                new BigDecimal("450000.00"), "VND", paymentMethod);
        when(orderApi.getOrderForPaymentOrThrow(id)).thenReturn(dto);
        when(orderApi.lockOrderForPaymentOrThrow(id)).thenReturn(dto);
        return id;
    }

    @Test
    void test056_providersReflectConfigurationAndSandboxIsOnlyAnExplicitDevFallback() {
        PaymentCheckoutGatewayService none = service("", "", false);
        assertThat(none.listProviders().providers()).isEmpty();
        assertThat(none.isOnlinePaymentAvailable()).isFalse();

        PaymentCheckoutGatewayService sandboxOnly = service("", "", true);
        assertThat(sandboxOnly.listProviders().providers()).extracting("id").containsExactly("sandbox");

        PaymentCheckoutGatewayService vnpay = service("TMN001", "secret", true);
        assertThat(vnpay.listProviders().providers()).extracting("id").containsExactly("vnpay");
        assertThat(vnpay.listProviders().providers().get(0).sandbox()).isTrue();
        assertThat(vnpay.isOnlinePaymentAvailable()).isTrue();
    }

    @Test
    void test057_onlyTheOwnerCanStartPaymentForAnUnpaidOnlineOrder() {
        PaymentCheckoutGatewayService svc = service("TMN001", "secret-key-vnpay", false);

        assertThatThrownBy(() -> svc.createCheckoutSession(
                customerId, order("PENDING_PAYMENT", "UNPAID", "ONLINE_GATEWAY", customerId), "sandbox", "1.1.1.1"))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("PAYMENT_PROVIDER_UNAVAILABLE"));
        assertThatThrownBy(() -> svc.createCheckoutSession(
                customerId, order("PENDING_PAYMENT", "UNPAID", "ONLINE_GATEWAY", UUID.randomUUID()), "vnpay", "1.1.1.1"))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("RESOURCE_NOT_FOUND"));
        assertThatThrownBy(() -> svc.createCheckoutSession(
                customerId, order("CONFIRMED", "UNPAID", "COD", customerId), "vnpay", "1.1.1.1"))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("ORDER_NOT_PAYABLE"));
        assertThatThrownBy(() -> svc.createCheckoutSession(
                customerId, order("CANCELLED", "UNPAID", "ONLINE_GATEWAY", customerId), "vnpay", "1.1.1.1"))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("ORDER_NOT_PAYABLE"));
        verify(sessions, never()).saveAndFlush(any());

        UUID payable = order("PENDING_PAYMENT", "UNPAID", "ONLINE_GATEWAY", customerId);
        var session = svc.createCheckoutSession(customerId, payable, "vnpay", "1.1.1.1");

        ArgumentCaptor<PaymentCheckoutSessionEntity> saved = ArgumentCaptor.forClass(PaymentCheckoutSessionEntity.class);
        verify(sessions).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getOrderId()).isEqualTo(payable);
        assertThat(saved.getValue().getProviderReference()).isEqualTo(session.reference()).matches("[0-9]{15}");
        assertThat(saved.getValue().getAmount()).isEqualByComparingTo("450000.00");
        assertThat(saved.getValue().getStatus()).isEqualTo("OPEN");

        // The signed URL carries the reference, the amount x100 and a hash over exactly the other parameters.
        String query = session.checkoutUrl().substring(session.checkoutUrl().indexOf('?') + 1);
        Map<String, String> params = new TreeMap<>();
        for (String pair : query.split("&")) {
            String[] kv = pair.split("=", 2);
            params.put(kv[0], URLDecoder.decode(kv[1], StandardCharsets.UTF_8));
        }
        assertThat(params).containsEntry("vnp_TxnRef", session.reference()).containsEntry("vnp_Amount", "45000000")
                .containsEntry("vnp_ReturnUrl", RETURN_URL);
        String hash = params.remove("vnp_SecureHash");
        assertThat(PaymentCheckoutGatewayService.hmacHex(
                "HmacSHA512", "secret-key-vnpay", PaymentCheckoutGatewayService.vnpayCanonicalQuery(params)))
                .isEqualTo(hash);
    }

    @Test
    void test058_publicStatusLookupNeedsTheExactReferenceAndShowsServerVerifiedState() {
        PaymentCheckoutGatewayService svc = service("", "", true);
        assertThatThrownBy(() -> svc.getPaymentStatus("ORD-1"))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getStatus().value()).isEqualTo(404));
        when(sessions.findByProviderReference("123456789012345")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> svc.getPaymentStatus("123456789012345"))
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getStatus().value()).isEqualTo(404));

        UUID orderId = order("PENDING_PAYMENT", "UNPAID", "ONLINE_GATEWAY", customerId);
        when(sessions.findByProviderReference("223456789012345")).thenReturn(Optional.of(new PaymentCheckoutSessionEntity(
                UUID.randomUUID(), orderId, "sandbox", "223456789012345", new BigDecimal("450000.00"), "VND",
                NOW.plusSeconds(900), NOW)));
        var status = svc.getPaymentStatus("223456789012345");
        assertThat(status.orderNumber()).isEqualTo("ORD-000123");
        assertThat(status.paymentStatus()).isEqualTo("UNPAID");
        assertThat(status.sessionStatus()).isEqualTo("OPEN");

        // The sandbox only sends the customer back to the shop; it never marks anything paid.
        UUID payable = order("PENDING_PAYMENT", "UNPAID", "ONLINE_GATEWAY", customerId);
        var session = svc.createCheckoutSession(customerId, payable, "sandbox", null);
        assertThat(session.checkoutUrl()).isEqualTo(RETURN_URL + "?provider=sandbox&reference=" + session.reference());
    }

    @Test
    void test065_anOrderGetsAtMostFiveCheckoutSessions() {
        PaymentCheckoutGatewayService svc = service("", "", true);
        UUID payable = order("PENDING_PAYMENT", "UNPAID", "ONLINE_GATEWAY", customerId);

        when(sessions.countByOrderId(payable)).thenReturn(4L);
        assertThat(svc.createCheckoutSession(customerId, payable, "sandbox", null).reference()).matches("[0-9]{15}");

        when(sessions.countByOrderId(payable)).thenReturn(5L);
        assertThatThrownBy(() -> svc.createCheckoutSession(customerId, payable, "sandbox", null))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode())
                        .isEqualTo("CHECKOUT_SESSION_LIMIT"));
        verify(sessions, times(1)).saveAndFlush(any());
        // The count is taken after the order row lock, so parallel requests are counted one after another.
        org.mockito.InOrder lockThenCount = org.mockito.Mockito.inOrder(orderApi, sessions);
        lockThenCount.verify(orderApi).lockOrderForPaymentOrThrow(payable);
        lockThenCount.verify(sessions).countByOrderId(payable);
    }
}
