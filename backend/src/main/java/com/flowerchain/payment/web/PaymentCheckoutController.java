package com.flowerchain.payment.web;

import com.flowerchain.payment.application.PaymentCheckoutGatewayService;
import com.flowerchain.payment.application.PaymentCheckoutGatewayService.CheckoutSessionDto;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/storefront/payments")
public class PaymentCheckoutController {

    public record CreateCheckoutSessionRequest(@NotNull UUID orderId, String provider) {}

    private final PaymentCheckoutGatewayService checkoutGatewayService;

    public PaymentCheckoutController(PaymentCheckoutGatewayService checkoutGatewayService) {
        this.checkoutGatewayService = checkoutGatewayService;
    }

    @PostMapping("/checkout-session")
    public CheckoutSessionDto createCheckoutSession(
            @AuthenticationPrincipal FlowerChainPrincipal principal,
            @Valid @RequestBody CreateCheckoutSessionRequest request,
            HttpServletRequest httpRequest) {
        if (principal == null || !"CUSTOMER".equals(principal.actorType())) {
            throw FlowerChainException.unauthorized("AUTH_UNAUTHORIZED", "Customer authentication required.");
        }
        return checkoutGatewayService.createCheckoutSession(
                principal.actorId(), request.orderId(), request.provider(), httpRequest.getRemoteAddr());
    }
}
