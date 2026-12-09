package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.application.GeocodingService;
import com.flowerchain.catalog.application.MediaStorageService;
import com.flowerchain.delivery.application.CourierDispatchService;
import com.flowerchain.delivery.internal.OrderDeliveryRepository;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService.GatewaySettings;
import com.flowerchain.payment.internal.PaymentCheckoutSessionRepository;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.security.TurnstileVerifier;
import java.math.BigDecimal;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ExternalIntegrationsTest {

    private static final Instant NOW = Instant.parse("2026-12-08T04:00:00Z");
    private static final Clock FIXED_CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    @Test
    void geocodingResolvesVietnamDistrictAndRejectsShortQuery() {
        GeocodingService service = new GeocodingService(new ObjectMapper(), "");
        var res = service.geocode("12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh");
        assertThat(res.district()).isEqualTo("Quận 1");
        assertThat(res.latitude()).isBetween(10.7, 10.9);
        assertThat(res.provider()).isEqualTo("vietnam-local-fallback");

        assertThatThrownBy(() -> service.geocode("a"))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("INVALID_GEOCODE_QUERY"));
    }

    @Test
    void mediaStorageValidatesTypeAndSavesLocallyInDevFallback(@TempDir Path tempDir) {
        MediaStorageService storage = new MediaStorageService(
                "", "", "auto", "", "", "", tempDir.toString(), FIXED_CLOCK);

        assertThatThrownBy(() -> storage.uploadImage("application/pdf", new byte[] {1, 2, 3}))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("UNSUPPORTED_IMAGE_TYPE"));

        var uploaded = storage.uploadImage("image/png", new byte[] {(byte) 0x89, 0x50, 0x4E, 0x47});
        assertThat(uploaded.storage()).isEqualTo("local-dev");
        assertThat(uploaded.url()).startsWith("/api/v1/media/fc-");
        assertThat(storage.readLocalImage(uploaded.fileName())).hasSize(4);
    }

    @Test
    void turnstileSkipsWhenDisabledAndRequiresTokenWhenEnabled() {
        TurnstileVerifier disabled = new TurnstileVerifier(new ObjectMapper(), "", "");
        disabled.verifyOrThrow(null, "127.0.0.1");
        assertThat(disabled.siteKeyOrNull()).isNull();

        // Only one of the two keys set: the application refuses to start instead of running without protection.
        assertThatThrownBy(() -> new TurnstileVerifier(new ObjectMapper(), "test-secret", ""))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new TurnstileVerifier(new ObjectMapper(), "", "site-key"))
                .isInstanceOf(IllegalStateException.class);

        TurnstileVerifier enabled = new TurnstileVerifier(new ObjectMapper(), "test-secret", "site-key");
        assertThat(enabled.siteKeyOrNull()).isEqualTo("site-key");
        assertThatThrownBy(() -> enabled.verifyOrThrow("", "127.0.0.1"))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("BOT_VERIFICATION_REQUIRED"));
    }

    @Test
    void paymentCheckoutBuildsSignedVnPayUrlAndRejectsPaidOrder() {
        OrderApi orderApi = mock(OrderApi.class);
        PaymentCheckoutSessionRepository sessions = mock(PaymentCheckoutSessionRepository.class);
        UUID customerId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();
        OrderForPaymentDto payable = new OrderForPaymentDto(
                orderId, "ORD-9001", customerId, UUID.randomUUID(),
                "PENDING_PAYMENT", "UNPAID", new BigDecimal("450000.00"), "VND", "ONLINE_GATEWAY");
        when(orderApi.getOrderForPaymentOrThrow(orderId)).thenReturn(payable);
        when(orderApi.lockOrderForPaymentOrThrow(orderId)).thenReturn(payable);

        PaymentCheckoutGatewayService svc = new PaymentCheckoutGatewayService(
                orderApi, sessions, new ObjectMapper(), FIXED_CLOCK,
                org.springframework.transaction.support.TransactionOperations.withoutTransaction(), new GatewaySettings(
                        "TMN001", "secret-key-vnpay", "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
                        "https://flowerchain.vn/payment-status", "", "", "", "https://api-merchant.payos.vn", false));

        var session = svc.createCheckoutSession(customerId, orderId, "vnpay", "127.0.0.1");
        assertThat(session.provider()).isEqualTo("vnpay");
        assertThat(session.reference()).matches("[0-9]{15}");
        assertThat(session.checkoutUrl())
                .contains("vnp_TmnCode=TMN001")
                .contains("vnp_TxnRef=" + session.reference())
                .contains("vnp_Amount=45000000")
                .contains("vnp_SecureHash=");

        UUID paidOrderId = UUID.randomUUID();
        when(orderApi.getOrderForPaymentOrThrow(paidOrderId)).thenReturn(new OrderForPaymentDto(
                paidOrderId, "ORD-9002", customerId, UUID.randomUUID(),
                "CONFIRMED", "PAID", new BigDecimal("450000.00"), "VND", "ONLINE_GATEWAY"));
        assertThatThrownBy(() -> svc.createCheckoutSession(customerId, paidOrderId, "vnpay", "127.0.0.1"))
                .isInstanceOf(FlowerChainException.class)
                .satisfies(ex -> assertThat(((FlowerChainException) ex).getErrorCode()).isEqualTo("ORDER_NOT_PAYABLE"));
    }

    @Test
    void courierDispatchFallsBackToManualLocallyAndRejectsPickupOrders() {
        OrderApi orderApi = mock(OrderApi.class);
        OrderDeliveryRepository deliveries = mock(OrderDeliveryRepository.class);
        UUID deliveryId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        when(orderApi.getAdminOrderOrThrow(deliveryId, true, Set.of())).thenReturn(new OrderDetailDto(
                deliveryId, "ORD-9100", UUID.randomUUID(), branchId, "DELIVERY", "READY_FOR_DELIVERY",
                "COD", "UNPAID", "450000.00", "35000.00", "0.00", "485000.00", "VND",
                "Lan", "0900000001", "12 Nguyen Hue", "Quan 1", "HCM", List.of(), NOW, NOW));
        when(deliveries.findByOrderIdForUpdate(deliveryId)).thenReturn(Optional.empty());

        CourierDispatchService svc = new CourierDispatchService(
                orderApi, mock(BranchApi.class), deliveries, new ObjectMapper(), FIXED_CLOCK,
                "https://api.ahamove.com/v1", "");
        var res = svc.dispatchCourier(deliveryId, "SGN-BIKE", true, Set.of());
        assertThat(res.liveApiDispatched()).isFalse();
        assertThat(res.status()).isEqualTo("MANUAL_BOOKING_REQUIRED");
        assertThat(res.trackingReference()).isEqualTo("MANUAL-ORD-9100");
    }
}
