package com.flowerchain.payment.web;

import com.flowerchain.payment.api.PaymentApi.PaymentDto;
import com.flowerchain.payment.api.PaymentApi.RefundDto;
import com.flowerchain.payment.api.PaymentApi.WebhookAckDto;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import com.flowerchain.shared.api.IdempotencyExecutor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class PaymentController {

    private final PaymentService paymentService;
    private final BranchAuthorizationGuard branchGuard;
    private final IdempotencyExecutor idempotencyExecutor;
    private final boolean sandboxWebhookEnabled;

    public PaymentController(
            PaymentService paymentService,
            BranchAuthorizationGuard branchGuard,
            IdempotencyExecutor idempotencyExecutor,
            @Value("${flowerchain.payment.sandbox-webhook-enabled:false}") boolean sandboxWebhookEnabled) {
        this.paymentService = paymentService;
        this.branchGuard = branchGuard;
        this.idempotencyExecutor = idempotencyExecutor;
        this.sandboxWebhookEnabled = sandboxWebhookEnabled;
    }

    public record CreateRefundRequest(
            @NotBlank @Pattern(regexp = "^[0-9]+(\\.[0-9]{1,2})?$") String refundAmount,
            @NotBlank @Size(min = 5, max = 500) String reason,
            @Size(max = 128) String externalRefundRef) {}

    @PostMapping("/api/v1/webhooks/payments/{provider}")
    public WebhookAckDto receivePaymentWebhook(
            @PathVariable String provider,
            @RequestHeader(name = "X-Payment-Signature", required = false) String signatureHeader,
            @RequestBody(required = false) String rawBody) {
        // Security review of TASK-044, finding #1: the shared-secret test route is off unless a test or development
        // environment turns it on. Real gateways use their own routes and their own documented verification.
        if (!sandboxWebhookEnabled) {
            throw FlowerChainException.notFound("No payment webhook route for provider " + provider + ".");
        }
        return paymentService.processWebhook(provider, signatureHeader, rawBody);
    }

    @PostMapping("/api/v1/admin/payments/{paymentId}/refunds")
    @ResponseStatus(HttpStatus.CREATED)
    public RefundDto createPaymentRefund(
            @PathVariable UUID paymentId,
            @RequestHeader(name = "Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody CreateRefundRequest request) {
        FlowerChainPrincipal principal =
                branchGuard.requireAnyRole("SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER");
        String payloadSignature = paymentId + "|" + request.refundAmount() + "|" + request.reason();
        return idempotencyExecutor.executeIdempotently(
                idempotencyKey,
                "STAFF:" + principal.actorId(),
                "POST /api/v1/admin/payments/" + paymentId + "/refunds",
                payloadSignature,
                RefundDto.class,
                () -> paymentService.createRefund(
                        paymentId,
                        request.refundAmount(),
                        request.reason(),
                        request.externalRefundRef(),
                        principal.actorId(),
                        principal.globalAccess(),
                        principal.authorizedBranchIds()));
    }

    @GetMapping("/api/v1/admin/payments")
    public List<PaymentDto> listOrderPayments(@RequestParam UUID orderId) {
        FlowerChainPrincipal principal = branchGuard.requireAnyRole(
                "SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER", "SALES_STAFF");
        return paymentService.listOrderPayments(
                orderId, principal.globalAccess(), principal.authorizedBranchIds());
    }
}
