package com.flowerchain.reporting.web;

import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.reporting.api.ReportingApi.RevenueReportDto;
import com.flowerchain.reporting.application.ReportingService;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/reports")
public class ReportingController {

    private final ReportingService reportingService;
    private final BranchApi branchApi;
    private final BranchAuthorizationGuard branchGuard;

    public ReportingController(
            ReportingService reportingService,
            BranchApi branchApi,
            BranchAuthorizationGuard branchGuard) {
        this.reportingService = reportingService;
        this.branchApi = branchApi;
        this.branchGuard = branchGuard;
    }

    @GetMapping("/revenue")
    public RevenueReportDto getRevenueReport(
            @RequestParam(required = false) UUID branchId,
            @RequestParam Instant from,
            @RequestParam Instant to) {
        branchGuard.requireAnyRole("SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER");
        Set<UUID> allBranchIds = branchApi.listActiveBranches().stream()
                .map(BranchDto::id)
                .collect(Collectors.toSet());
        Set<UUID> effectiveBranchIds =
                branchGuard.resolveEffectiveBranchFilter(Optional.ofNullable(branchId), allBranchIds);
        return reportingService.getRevenueReport(effectiveBranchIds, from, to);
    }
}
