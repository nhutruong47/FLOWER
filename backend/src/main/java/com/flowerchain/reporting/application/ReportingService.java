package com.flowerchain.reporting.application;

import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.reporting.api.ReportingApi;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReportingService implements ReportingApi {

    private final OrderApi orderApi;
    private final BranchApi branchApi;

    public ReportingService(OrderApi orderApi, BranchApi branchApi) {
        this.orderApi = orderApi;
        this.branchApi = branchApi;
    }

    @Transactional(readOnly = true)
    public RevenueReportDto getRevenueReport(Set<UUID> effectiveBranchIds, Instant from, Instant to) {
        if (from == null || to == null || from.isAfter(to)) {
            throw FlowerChainException.badRequest(
                    "INVALID_REPORT_DATE_RANGE", "'from' and 'to' are required and 'from' must not be after 'to'.");
        }

        List<OrderDetailDto> orders = orderApi.findOrdersForRevenueReport(effectiveBranchIds, from, to);
        Map<UUID, List<OrderDetailDto>> ordersByBranch = orders.stream()
                .filter(o -> !"CANCELLED".equals(o.status()))
                .collect(Collectors.groupingBy(OrderDetailDto::processingBranchId));

        List<BranchRevenueSummaryDto> branchSummaries = new ArrayList<>();
        BigDecimal totalChainRevenue = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        int totalChainOrders = 0;

        List<UUID> sortedBranchIds = new ArrayList<>(effectiveBranchIds);
        sortedBranchIds.sort(Comparator.comparing(UUID::toString));

        for (UUID branchId : sortedBranchIds) {
            BranchDto branch = branchApi.getBranchOrThrow(branchId);
            List<OrderDetailDto> branchOrders = ordersByBranch.getOrDefault(branchId, List.of());

            int completedCount = 0;
            int deliveryCount = 0;
            int pickupCount = 0;
            BigDecimal branchRevenue = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

            for (OrderDetailDto order : branchOrders) {
                if ("DELIVERY".equals(order.fulfilmentType())) {
                    deliveryCount++;
                } else if ("PICKUP".equals(order.fulfilmentType())) {
                    pickupCount++;
                }
                if ("COMPLETED".equals(order.status()) || "PAID".equals(order.paymentStatus())) {
                    completedCount++;
                    // REQ-006: Revenue is calculated from order line / order total snapshots, never live catalog prices
                    branchRevenue = branchRevenue.add(new BigDecimal(order.totalAmount()).setScale(2, RoundingMode.HALF_UP));
                }
            }

            totalChainRevenue = totalChainRevenue.add(branchRevenue);
            totalChainOrders += branchOrders.size();

            branchSummaries.add(new BranchRevenueSummaryDto(
                    branchId,
                    branch.name(),
                    completedCount,
                    deliveryCount,
                    pickupCount,
                    branchRevenue.toPlainString()));
        }

        return new RevenueReportDto(
                from,
                to,
                "VND",
                totalChainRevenue.toPlainString(),
                totalChainOrders,
                branchSummaries);
    }
}
