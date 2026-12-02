package com.flowerchain.notification.web;

import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.notification.api.NotificationApi.NotificationDto;
import com.flowerchain.notification.application.NotificationService;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import com.flowerchain.shared.api.PageResponse;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class NotificationController {

    private final NotificationService notificationService;
    private final BranchApi branchApi;
    private final BranchAuthorizationGuard branchGuard;

    public NotificationController(
            NotificationService notificationService,
            BranchApi branchApi,
            BranchAuthorizationGuard branchGuard) {
        this.notificationService = notificationService;
        this.branchApi = branchApi;
        this.branchGuard = branchGuard;
    }

    @GetMapping("/api/v1/storefront/notifications")
    public PageResponse<NotificationDto> listCustomerNotifications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        return notificationService.listCustomerNotifications(customer.actorId(), page, size);
    }

    @GetMapping("/api/v1/admin/notifications")
    public PageResponse<NotificationDto> listAdminNotifications(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Set<UUID> allBranchIds = branchApi.listActiveBranches().stream()
                .map(BranchDto::id)
                .collect(Collectors.toSet());
        Set<UUID> effectiveBranchIds =
                branchGuard.resolveEffectiveBranchFilter(Optional.ofNullable(branchId), allBranchIds);
        return notificationService.listBranchNotifications(effectiveBranchIds, page, size);
    }
}
