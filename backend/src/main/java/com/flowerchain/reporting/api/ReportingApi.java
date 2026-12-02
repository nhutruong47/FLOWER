package com.flowerchain.reporting.api;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ReportingApi {

    record BranchRevenueSummaryDto(
            UUID branchId,
            String branchName,
            int completedOrdersCount,
            int deliveryOrdersCount,
            int pickupOrdersCount,
            String grossRevenue) {}

    record RevenueReportDto(
            Instant from,
            Instant to,
            String currencyCode,
            String totalChainRevenue,
            int totalChainOrders,
            List<BranchRevenueSummaryDto> branches) {}
}
