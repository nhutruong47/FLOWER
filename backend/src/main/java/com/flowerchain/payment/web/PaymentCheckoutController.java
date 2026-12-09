package com.flowerchain.payment.web;

import com.flowerchain.payment.application.GatewayNotificationService;
import com.flowerchain.payment.application.GatewayNotificationService.PayOsWebhookAck;
import com.flowerchain.payment.application.GatewayNotificationService.VnPayIpnAck;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService.CheckoutSessionDto;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService.PaymentProvidersDto;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService.PaymentStatusDto;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.util.Map;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Online payment (REQ-020): gateway choice, redirect, return-page status, and gateway notifications. */
@RestController
public class PaymentCheckoutController {

    public record CreateCheckoutSessionRequest(
            @NotNull UUID orderId, @NotNull @Pattern(regexp = "vnpay|payos|sandbox") String provider) {}

    private final PaymentCheckoutGatewayService checkoutGatewayService;
    private final GatewayNotificationService gatewayNotificationService;
    private final BranchAuthorizationGuard branchGuard;

    public PaymentCheckoutController(
            PaymentCheckoutGatewayService checkoutGatewayService,
            GatewayNotificationService gatewayNotificationService,
            BranchAuthorizationGuard branchGuard) {
        this.checkoutGatewayService = checkoutGatewayService;
        this.gatewayNotificationService = gatewayNotificationService;
        this.branchGuard = branchGuard;
    }

    /** Public: which online gateways the shop can offer right now. Empty when none is configured. */
    @GetMapping("/api/v1/storefront/payments/providers")
    public PaymentProvidersDto listPaymentProviders() {
        return checkoutGatewayService.listProviders();
    }

    @PostMapping("/api/v1/storefront/payments/checkout-session")
    public CheckoutSessionDto createCheckoutSession(
            @Valid @RequestBody CreateCheckoutSessionRequest request, HttpServletRequest httpRequest) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        return checkoutGatewayService.createCheckoutSession(
                customer.actorId(), request.orderId(), request.provider(), httpRequest.getRemoteAddr());
    }

    /** Public, by the random reference only the paying browser holds. Shows what the server has verified. */
    @GetMapping("/api/v1/storefront/payments/status")
    public PaymentStatusDto getPaymentStatus(@RequestParam String reference) {
        return checkoutGatewayService.getPaymentStatus(reference);
    }

    /** VNPay IPN (server-to-server GET). Always HTTP 200; RspCode tells VNPay whether to retry. */
    @GetMapping("/api/v1/webhooks/payments/vnpay/ipn")
    public VnPayIpnAck receiveVnPayIpn(@RequestParam Map<String, String> queryParams) {
        return gatewayNotificationService.handleVnPayIpn(queryParams);
    }

    /** PayOS webhook (server-to-server POST, JSON). */
    @PostMapping("/api/v1/webhooks/payments/payos/notify")
    public PayOsWebhookAck receivePayOsWebhook(@RequestBody(required = false) String rawBody) {
        return gatewayNotificationService.handlePayOsWebhook(rawBody);
    }
}
