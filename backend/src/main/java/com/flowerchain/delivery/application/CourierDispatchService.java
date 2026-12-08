package com.flowerchain.delivery.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.shared.api.FlowerChainException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Instant courier dispatch adapter (Ahamove API) with safe manual fallback when API key is not configured.
 */
@Service
public class CourierDispatchService {

    private static final Logger log = LoggerFactory.getLogger(CourierDispatchService.class);

    public record CourierDispatchResult(
            UUID orderId,
            String courierProvider,
            String trackingReference,
            String status,
            boolean liveApiDispatched) {}

    private final OrderApi orderApi;
    private final ObjectMapper objectMapper;
    private final String ahamoveBaseUrl;
    private final String ahamoveApiKey;
    private final HttpClient httpClient;

    public CourierDispatchService(
            OrderApi orderApi,
            ObjectMapper objectMapper,
            @Value("${flowerchain.courier.ahamove-base-url:https://api.ahamove.com/v1}") String ahamoveBaseUrl,
            @Value("${flowerchain.courier.ahamove-api-key:}") String ahamoveApiKey) {
        this.orderApi = orderApi;
        this.objectMapper = objectMapper;
        this.ahamoveBaseUrl = (ahamoveBaseUrl == null ? "" : ahamoveBaseUrl.trim()).replaceAll("/+$", "");
        this.ahamoveApiKey = ahamoveApiKey == null ? "" : ahamoveApiKey.trim();
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
    }

    public boolean isAhamoveEnabled() {
        return !ahamoveApiKey.isBlank();
    }

    public CourierDispatchResult dispatchCourier(
            UUID orderId,
            String serviceCode,
            boolean callerHasGlobalAccess,
            Set<UUID> callerAuthorizedBranchIds) {
        OrderDetailDto order = orderApi.getAdminOrderOrThrow(orderId, callerHasGlobalAccess, callerAuthorizedBranchIds);
        if (!"DELIVERY".equals(order.fulfilmentType())) {
            throw FlowerChainException.badRequest("NOT_DELIVERY_ORDER", "Courier dispatch applies only to DELIVERY orders.");
        }

        if (isAhamoveEnabled()) {
            try {
                String payload = objectMapper.writeValueAsString(Map.of(
                        "service_id", (serviceCode == null || serviceCode.isBlank()) ? "SGN-BIKE" : serviceCode.trim(),
                        "remarks", "FlowerChain " + order.orderNumber(),
                        "path", List.of(
                                Map.of("address", "FlowerChain Branch " + order.processingBranchId()),
                                Map.of(
                                        "address",
                                        order.deliveryStreetAddress() + ", " + order.deliveryDistrict() + ", " + order.deliveryCity(),
                                        "name", order.recipientName(),
                                        "mobile", order.recipientPhone()))));
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(ahamoveBaseUrl + "/order/create"))
                        .timeout(Duration.ofSeconds(10))
                        .header("Authorization", "Bearer " + ahamoveApiKey)
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(payload))
                        .build();
                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() >= 200 && response.statusCode() < 300) {
                    JsonNode root = objectMapper.readTree(response.body());
                    String tracking = root.path("order_id").asText("AHA-" + order.orderNumber());
                    return new CourierDispatchResult(orderId, "Ahamove", tracking, "DISPATCHED", true);
                }
                log.warn("Ahamove dispatch returned status={}", response.statusCode());
            } catch (Exception ex) {
                log.warn("Ahamove dispatch failed: {}", ex.getMessage());
            }
        }

        String manualRef = "MANUAL-" + order.orderNumber();
        return new CourierDispatchResult(orderId, "Manual/Local", manualRef, "MANUAL_BOOKING_REQUIRED", false);
    }
}
