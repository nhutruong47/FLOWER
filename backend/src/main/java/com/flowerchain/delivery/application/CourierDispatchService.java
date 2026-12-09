package com.flowerchain.delivery.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.delivery.internal.OrderDeliveryEntity;
import com.flowerchain.delivery.internal.OrderDeliveryRepository;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.shared.api.FlowerChainException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Books an instant courier (Ahamove) for a delivery order, with a manual fallback when no API key is configured
 * (TASK-044). Branch scope is checked through the order module (REQ-011). A booking is stored on the order's
 * delivery record under a row lock, so repeated clicks return the first booking instead of booking twice.
 */
@Service
public class CourierDispatchService {

    private static final Logger log = LoggerFactory.getLogger(CourierDispatchService.class);
    static final String AHAMOVE = "Ahamove";
    private static final Set<String> DISPATCHABLE_STATUSES = Set.of("CONFIRMED", "PREPARING", "READY_FOR_DELIVERY");

    public record CourierDispatchResult(
            UUID orderId,
            String courierProvider,
            String trackingReference,
            String status,
            boolean liveApiDispatched) {}

    private final OrderApi orderApi;
    private final BranchApi branchApi;
    private final OrderDeliveryRepository deliveryRepository;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final String ahamoveBaseUrl;
    private final String ahamoveApiKey;
    private final HttpClient httpClient;

    public CourierDispatchService(
            OrderApi orderApi,
            BranchApi branchApi,
            OrderDeliveryRepository deliveryRepository,
            ObjectMapper objectMapper,
            Clock clock,
            @Value("${flowerchain.courier.ahamove-base-url:https://api.ahamove.com/v1}") String ahamoveBaseUrl,
            @Value("${flowerchain.courier.ahamove-api-key:}") String ahamoveApiKey) {
        this.orderApi = orderApi;
        this.branchApi = branchApi;
        this.deliveryRepository = deliveryRepository;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.ahamoveBaseUrl = (ahamoveBaseUrl == null ? "" : ahamoveBaseUrl.trim()).replaceAll("/+$", "");
        this.ahamoveApiKey = ahamoveApiKey == null ? "" : ahamoveApiKey.trim();
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
    }

    public boolean isAhamoveEnabled() {
        return !ahamoveApiKey.isBlank();
    }

    @Transactional
    public CourierDispatchResult dispatchCourier(
            UUID orderId,
            String serviceCode,
            boolean callerHasGlobalAccess,
            Set<UUID> callerAuthorizedBranchIds) {
        OrderDetailDto order = orderApi.getAdminOrderOrThrow(orderId, callerHasGlobalAccess, callerAuthorizedBranchIds);
        if (!"DELIVERY".equals(order.fulfilmentType())) {
            throw FlowerChainException.badRequest("NOT_DELIVERY_ORDER", "Courier dispatch applies only to DELIVERY orders.");
        }
        if (!DISPATCHABLE_STATUSES.contains(order.status())) {
            throw FlowerChainException.conflict(
                    "ORDER_NOT_DISPATCHABLE",
                    "Order cannot be handed to a courier",
                    "Order " + order.orderNumber() + " is " + order.status() + ".");
        }
        if ("ONLINE_GATEWAY".equals(order.paymentMethod()) && !"PAID".equals(order.paymentStatus())) {
            throw FlowerChainException.conflict(
                    "ORDER_NOT_DISPATCHABLE",
                    "Order cannot be handed to a courier",
                    "Online order " + order.orderNumber() + " has not been paid yet.");
        }

        OrderDeliveryEntity delivery = deliveryRepository.findByOrderIdForUpdate(orderId).orElse(null);
        if (delivery != null && AHAMOVE.equals(delivery.getCourierName())
                && delivery.getTrackingReference() != null && !delivery.getTrackingReference().isBlank()) {
            return new CourierDispatchResult(orderId, AHAMOVE, delivery.getTrackingReference(), "ALREADY_DISPATCHED", true);
        }

        if (isAhamoveEnabled() && delivery != null) {
            String tracking = bookAhamove(order, serviceCode);
            if (tracking != null) {
                delivery.recordCourierBooking(AHAMOVE, tracking, Instant.now(clock));
                deliveryRepository.save(delivery);
                return new CourierDispatchResult(orderId, AHAMOVE, tracking, "DISPATCHED", true);
            }
        }

        String manualRef = "MANUAL-" + order.orderNumber();
        return new CourierDispatchResult(orderId, "Manual/Local", manualRef, "MANUAL_BOOKING_REQUIRED", false);
    }

    /** Returns the Ahamove order id, or null when the booking failed (the caller falls back to manual booking). */
    private String bookAhamove(OrderDetailDto order, String serviceCode) {
        try {
            BranchDto branch = branchApi.getBranchOrThrow(order.processingBranchId());
            Map<String, Object> pickup = new LinkedHashMap<>();
            pickup.put("address", branch.streetAddress() + ", " + branch.district() + ", " + branch.city());
            if (branch.latitude() != null && branch.longitude() != null) {
                pickup.put("lat", branch.latitude());
                pickup.put("lng", branch.longitude());
            }
            pickup.put("name", branch.name());
            pickup.put("mobile", branch.phone());

            Map<String, Object> dropOff = new LinkedHashMap<>();
            dropOff.put("address",
                    order.deliveryStreetAddress() + ", " + order.deliveryDistrict() + ", " + order.deliveryCity());
            dropOff.put("name", order.recipientName());
            dropOff.put("mobile", order.recipientPhone());
            if ("COD".equals(order.paymentMethod())) {
                // The courier collects the order total from the recipient.
                dropOff.put("cod", new BigDecimal(order.totalAmount()).longValue());
            }

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("service_id", (serviceCode == null || serviceCode.isBlank()) ? "SGN-BIKE" : serviceCode.trim());
            payload.put("remarks", "FlowerChain " + order.orderNumber());
            payload.put("path", List.of(pickup, dropOff));

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(ahamoveBaseUrl + "/order/create"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + ahamoveApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 == 2) {
                JsonNode root = objectMapper.readTree(response.body());
                String tracking = root.path("order_id").asText("");
                if (!tracking.isBlank() && tracking.length() <= 128) {
                    return tracking;
                }
                log.warn("Ahamove accepted the request but returned no order_id");
            } else {
                log.warn("Ahamove dispatch returned status={}", response.statusCode());
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("Ahamove dispatch interrupted");
        } catch (Exception ex) {
            log.warn("Ahamove dispatch failed: {}", ex.getClass().getSimpleName());
        }
        return null;
    }
}
