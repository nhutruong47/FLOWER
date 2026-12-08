package com.flowerchain.delivery.web;

import com.flowerchain.delivery.application.CourierDispatchService;
import com.flowerchain.delivery.application.CourierDispatchService.CourierDispatchResult;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import java.util.UUID;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/orders/{orderId}/delivery")
public class CourierDispatchController {

    private final CourierDispatchService courierDispatchService;
    private final BranchAuthorizationGuard branchGuard;

    public CourierDispatchController(
            CourierDispatchService courierDispatchService, BranchAuthorizationGuard branchGuard) {
        this.courierDispatchService = courierDispatchService;
        this.branchGuard = branchGuard;
    }

    @PostMapping("/dispatch-courier")
    public CourierDispatchResult dispatchCourier(
            @PathVariable UUID orderId,
            @RequestParam(value = "serviceCode", required = false) String serviceCode) {
        FlowerChainPrincipal principal = branchGuard.requireAnyRole(
                "SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER", "SALES_STAFF", "DELIVERY_STAFF");
        return courierDispatchService.dispatchCourier(
                orderId, serviceCode, principal.globalAccess(), principal.authorizedBranchIds());
    }
}
