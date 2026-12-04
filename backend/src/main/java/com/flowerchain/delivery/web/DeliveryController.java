package com.flowerchain.delivery.web;

import com.flowerchain.delivery.api.DeliveryApi.OrderDeliveryDto;
import com.flowerchain.delivery.application.DeliveryService;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import com.flowerchain.shared.api.validation.NoBidiControls;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/orders/{orderId}/delivery")
public class DeliveryController {

    private final DeliveryService deliveryService;
    private final BranchAuthorizationGuard branchGuard;

    public DeliveryController(DeliveryService deliveryService, BranchAuthorizationGuard branchGuard) {
        this.deliveryService = deliveryService;
        this.branchGuard = branchGuard;
    }

    public record UpsertDeliveryTrackingRequest(
            UUID assignedDeliveryStaffId,
            @Size(max = 150) @NoBidiControls String courierName,
            @Size(max = 128) @NoBidiControls String trackingReference,
            @Size(max = 500) @NoBidiControls String handoverNote) {}

    @GetMapping
    public OrderDeliveryDto getDeliveryTracking(@PathVariable UUID orderId) {
        FlowerChainPrincipal principal = branchGuard.requireAnyRole(
                "SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER", "SALES_STAFF", "DELIVERY_STAFF");
        return deliveryService.getDeliveryTrackingOrThrow(
                orderId, principal.globalAccess(), principal.authorizedBranchIds());
    }

    @PutMapping
    public OrderDeliveryDto upsertDeliveryTracking(
            @PathVariable UUID orderId,
            @Valid @RequestBody UpsertDeliveryTrackingRequest request) {
        FlowerChainPrincipal principal = branchGuard.requireAnyRole(
                "SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER", "SALES_STAFF", "DELIVERY_STAFF");
        return deliveryService.upsertDeliveryTracking(
                orderId,
                request.assignedDeliveryStaffId(),
                request.courierName(),
                request.trackingReference(),
                request.handoverNote(),
                principal.actorId(),
                principal.globalAccess(),
                principal.authorizedBranchIds());
    }
}
