package com.flowerchain.payment.web;

import com.flowerchain.payment.api.PaymentApi.PaymentDto;
import com.flowerchain.payment.api.PaymentApi.RefundDto;
import com.flowerchain.payment.api.PaymentApi.WebhookAckDto;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import com.flowerchain.shared.api.IdempotencyExecutor;
import com.flowerchain.shared.api.validation.MinVisibleChars;
import com.flowerchain.shared.api.validation.NoBidiControls;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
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

    public PaymentController(
            PaymentService paymentService,
            BranchAuthorizationGuard branchGuard,
            IdempotencyExecutor idempotencyExecutor) {
        this.paymentService = paymentService;
        this.branchGuard = branchGuard;
        this.idempotencyExecutor = idempotencyExecutor;
    }

    public record CreateRefundRequest(
            // At most 17 digits: the column is numeric(19, 2), and a longer value failed with 500 (BUG-024).
            @NotBlank @Pattern(regexp = "^[0-9]{1,17}([.][0-9]{1,2})?$",
                    message = "must be an amount of at most 17 digits and 2 decimals")
            String refundAmount,
            @NotBlank @Size(max = 500) @MinVisibleChars(5) @NoBidiControls String reason,
            @Size(max = 128) @NoBidiControls String externalRefundRef) {}

    @PostMapping("/api/v1/webhooks/payments/{provider}")
    public WebhookAckDto receivePaymentWebhook(
            @PathVariable String provider,
            @RequestHeader(name = "X-Payment-Signature", required = false) String signatureHeader,
            @RequestBody(required = false) String rawBody) {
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
