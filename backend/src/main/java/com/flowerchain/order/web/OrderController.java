package com.flowerchain.order.web;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.MapperFeature;
import com.fasterxml.jackson.databind.ObjectWriter;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.branch.api.BranchDto;
import com.flowerchain.order.api.OrderApi.OrderDetailDto;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.application.OrderService.OrderItemInputDto;
import com.flowerchain.order.application.OrderService.OrderQuoteDto;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import com.flowerchain.shared.api.IdempotencyExecutor;
import com.flowerchain.shared.api.OnlinePaymentAvailability;
import com.flowerchain.shared.api.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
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
public class OrderController {

    // Use one idempotency scope across both order-creation URLs.
    private static final String PLACE_ORDER_SCOPE = "POST /api/v1/storefront/orders";
    private static final ObjectWriter CONFIRMED_ORDER_PAYLOAD_WRITER = JsonMapper.builder()
            .addModule(new JavaTimeModule())
            .enable(MapperFeature.SORT_PROPERTIES_ALPHABETICALLY)
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
            .build()
            .writerFor(PlaceOrderRequest.class);

    private final OrderService orderService;
    private final BranchApi branchApi;
    private final BranchAuthorizationGuard branchGuard;
    private final IdempotencyExecutor idempotencyExecutor;
    private final OnlinePaymentAvailability onlinePaymentAvailability;

    public OrderController(
            OrderService orderService,
            BranchApi branchApi,
            BranchAuthorizationGuard branchGuard,
            IdempotencyExecutor idempotencyExecutor,
            OnlinePaymentAvailability onlinePaymentAvailability) {
        this.orderService = orderService;
        this.branchApi = branchApi;
        this.branchGuard = branchGuard;
        this.idempotencyExecutor = idempotencyExecutor;
        this.onlinePaymentAvailability = onlinePaymentAvailability;
    }

    public record OrderItemRequest(@NotNull UUID productId, @Min(1) int quantity) {}

    public record OrderQuoteRequest(
            UUID browsingBranchId,
            @NotBlank @Pattern(regexp = "DELIVERY|PICKUP") String fulfilmentType,
            UUID pickupBranchId,
            @DecimalMin("-90.0") @DecimalMax("90.0") Double deliveryLatitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") Double deliveryLongitude,
            @NotEmpty @Valid List<OrderItemRequest> items) {}

    public record PlaceOrderRequest(
            @NotBlank @Pattern(regexp = "DELIVERY|PICKUP") String fulfilmentType,
            UUID pickupBranchId,
            @NotBlank @Pattern(regexp = "ONLINE_GATEWAY|COD|PAY_AT_PICKUP") String paymentMethod,
            @NotBlank @Size(min = 2, max = 150) String recipientName,
            @NotBlank @Size(min = 8, max = 32) String recipientPhone,
            @Size(max = 255) String deliveryStreetAddress,
            @Size(max = 100) String deliveryDistrict,
            @Size(max = 100) String deliveryCity,
            @DecimalMin("-90.0") @DecimalMax("90.0") Double deliveryLatitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") Double deliveryLongitude,
            Instant requestedSlotStart,
            Instant requestedSlotEnd,
            @NotBlank String confirmedTotalAmount,
            UUID confirmedProcessingBranchId,
            @NotEmpty @Valid List<OrderItemRequest> items) {}

    public record CancelOrderRequest(@NotBlank @Size(min = 3, max = 500) String reason) {}

    public record TransitionOrderStatusRequest(
            @NotBlank
            @Pattern(regexp = "CONFIRMED|PREPARING|READY_FOR_DELIVERY|OUT_FOR_DELIVERY|READY_FOR_PICKUP|COMPLETED|CANCELLED")
            String toStatus,
            @Size(max = 500) String note) {}

    public record ReassignOrderBranchRequest(
            @NotNull UUID newProcessingBranchId,
            @NotBlank @Size(min = 5, max = 500) String reason) {}

    @PostMapping("/api/v1/storefront/orders/quote")
    public OrderQuoteDto quoteStorefrontOrder(@Valid @RequestBody OrderQuoteRequest request) {
        branchGuard.requireCustomerPrincipal();
        List<OrderItemInputDto> items = request.items().stream()
                .map(i -> new OrderItemInputDto(i.productId(), i.quantity()))
                .toList();
        return orderService.quoteOrder(
                request.browsingBranchId(),
                request.fulfilmentType(),
                request.pickupBranchId(),
                request.deliveryLatitude(),
                request.deliveryLongitude(),
                items);
    }

    @PostMapping("/api/v1/storefront/orders/cod")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDetailDto placeCodStorefrontOrder(
            @RequestHeader(name = "Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody PlaceOrderRequest request) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        if (!"COD".equals(request.paymentMethod()) || !"DELIVERY".equals(request.fulfilmentType())) {
            throw FlowerChainException.badRequest(
                    "COD_DELIVERY_REQUIRED", "This checkout accepts DELIVERY orders paid by COD only.");
        }
        if (request.confirmedProcessingBranchId() == null) {
            throw FlowerChainException.badRequest(
                    "ORDER_BRANCH_CONFIRMATION_REQUIRED", "confirmedProcessingBranchId is required for COD checkout.");
        }
        return placeStorefrontOrder(idempotencyKey, request, customer);
    }

    /**
     * Delivery order paid online (REQ-020). The order starts PENDING_PAYMENT with stock reserved; the customer is
     * then sent to a gateway through {@code POST /api/v1/storefront/payments/checkout-session}, and only a
     * verified gateway notification marks it paid (REQ-009).
     */
    @PostMapping("/api/v1/storefront/orders/online")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDetailDto placeOnlineStorefrontOrder(
            @RequestHeader(name = "Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody PlaceOrderRequest request) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        if (!"ONLINE_GATEWAY".equals(request.paymentMethod()) || !"DELIVERY".equals(request.fulfilmentType())) {
            throw FlowerChainException.badRequest(
                    "ONLINE_DELIVERY_REQUIRED", "This checkout accepts DELIVERY orders paid by ONLINE_GATEWAY only.");
        }
        if (request.confirmedProcessingBranchId() == null) {
            throw FlowerChainException.badRequest(
                    "ORDER_BRANCH_CONFIRMATION_REQUIRED",
                    "confirmedProcessingBranchId is required for online checkout.");
        }
        if (!onlinePaymentAvailability.isOnlinePaymentAvailable()) {
            throw FlowerChainException.conflict(
                    "ONLINE_PAYMENT_UNAVAILABLE",
                    "Online payment unavailable",
                    "No online payment gateway is configured. Please choose cash on delivery.");
        }
        // Not through placeStorefrontOrder: that shared path is the COD-only storefront checkout (BUG-011 branch
        // restricts it to DELIVERY + COD), while this endpoint has already checked DELIVERY + ONLINE_GATEWAY and a
        // configured gateway. Same idempotency scope and payload fingerprint, so a key cannot be replayed across them.
        return idempotencyExecutor.executeIdempotentlySerialized(
                idempotencyKey,
                "CUSTOMER:" + customer.actorId(),
                PLACE_ORDER_SCOPE,
                placeOrderPayloadSignature(request),
                OrderDetailDto.class,
                () -> orderService.placeOrder(
                        customer.actorId(),
                        request.fulfilmentType(),
                        request.pickupBranchId(),
                        request.paymentMethod(),
                        request.recipientName(),
                        request.recipientPhone(),
                        request.deliveryStreetAddress(),
                        request.deliveryDistrict(),
                        request.deliveryCity(),
                        request.deliveryLatitude(),
                        request.deliveryLongitude(),
                        request.requestedSlotStart(),
                        request.requestedSlotEnd(),
                        request.confirmedTotalAmount(),
                        request.confirmedProcessingBranchId(),
                        request.items().stream()
                                .map(i -> new OrderItemInputDto(i.productId(), i.quantity()))
                                .toList()));
    }

    @PostMapping("/api/v1/storefront/orders")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderDetailDto placeStorefrontOrder(
            @RequestHeader(name = "Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody PlaceOrderRequest request) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        // Security review of TASK-044, finding #5: an online-payment order is placed only through the online
        // checkout, which checks that a gateway is configured and that the customer confirmed the branch.
        if ("ONLINE_GATEWAY".equals(request.paymentMethod())) {
            throw FlowerChainException.badRequest(
                    "ONLINE_CHECKOUT_REQUIRED", "Online-payment orders are placed at /api/v1/storefront/orders/online.");
        }
        return placeStorefrontOrder(idempotencyKey, request, customer);
    }

    private OrderDetailDto placeStorefrontOrder(
            String idempotencyKey, PlaceOrderRequest request, FlowerChainPrincipal customer) {
        return idempotencyExecutor.executeIdempotentlySerialized(
                idempotencyKey,
                "CUSTOMER:" + customer.actorId(),
                PLACE_ORDER_SCOPE,
                placeOrderPayloadSignature(request),
                OrderDetailDto.class,
                () -> {
                    List<OrderItemInputDto> items = request.items().stream()
                            .map(i -> new OrderItemInputDto(i.productId(), i.quantity()))
                            .toList();
                    return orderService.placeStorefrontCheckoutOrder(
                            customer.actorId(),
                            request.fulfilmentType(),
                            request.pickupBranchId(),
                            request.paymentMethod(),
                            request.recipientName(),
                            request.recipientPhone(),
                            request.deliveryStreetAddress(),
                            request.deliveryDistrict(),
                            request.deliveryCity(),
                            request.deliveryLatitude(),
                            request.deliveryLongitude(),
                            request.requestedSlotStart(),
                            request.requestedSlotEnd(),
                            request.confirmedTotalAmount(),
                            request.confirmedProcessingBranchId(),
                            items);
                });
    }

    static String placeOrderPayloadSignature(PlaceOrderRequest request) {
        if (request.confirmedProcessingBranchId() == null) {
            // Keep historical keys replayable for callers that did not confirm a processing branch.
            return request.fulfilmentType() + "|"
                    + request.pickupBranchId() + "|"
                    + request.paymentMethod() + "|"
                    + request.confirmedTotalAmount() + "|"
                    + request.items().stream()
                            .map(i -> i.productId() + ":" + i.quantity())
                            .collect(Collectors.joining(","));
        }
        try {
            return "confirmed-order-v1:" + CONFIRMED_ORDER_PAYLOAD_WRITER.writeValueAsString(request);
        } catch (JsonProcessingException e) {
            // Do not attach serializer exception details, which can include request data.
            throw new IllegalStateException("Could not fingerprint the confirmed order request.");
        }
    }

    @GetMapping("/api/v1/storefront/orders")
    public PageResponse<OrderDetailDto> listMyOrders(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        return orderService.listCustomerOrders(customer.actorId(), page, size);
    }

    @GetMapping("/api/v1/storefront/orders/{orderId}")
    public OrderDetailDto getMyOrder(@PathVariable UUID orderId) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        return orderService.getCustomerOrderOrThrow404(customer.actorId(), orderId);
    }

    @PostMapping("/api/v1/storefront/orders/{orderId}/cancel")
    public OrderDetailDto cancelMyOrder(
            @PathVariable UUID orderId, @Valid @RequestBody CancelOrderRequest request) {
        FlowerChainPrincipal customer = branchGuard.requireCustomerPrincipal();
        return orderService.cancelCustomerOrder(customer.actorId(), orderId, request.reason());
    }

    @GetMapping("/api/v1/admin/orders")
    public PageResponse<OrderDetailDto> listAdminOrders(
            @RequestParam(required = false) UUID branchId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String fulfilmentType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Set<UUID> allBranchIds = branchApi.listActiveBranches().stream()
                .map(BranchDto::id)
                .collect(Collectors.toSet());
        Set<UUID> effectiveBranchIds =
                branchGuard.resolveEffectiveBranchFilter(Optional.ofNullable(branchId), allBranchIds);
        return orderService.listAdminOrders(effectiveBranchIds, status, fulfilmentType, page, size);
    }

    @GetMapping("/api/v1/admin/orders/{orderId}")
    public OrderDetailDto getAdminOrder(@PathVariable UUID orderId) {
        FlowerChainPrincipal principal = branchGuard.requireStaffPrincipal();
        return orderService.getAdminOrderOrThrow(
                orderId, principal.globalAccess(), principal.authorizedBranchIds());
    }

    @PostMapping("/api/v1/admin/orders/{orderId}/status")
    public OrderDetailDto transitionOrderStatus(
            @PathVariable UUID orderId,
            @Valid @RequestBody TransitionOrderStatusRequest request) {
        FlowerChainPrincipal principal = branchGuard.requireAnyRole(
                "SYSTEM_OWNER", "HEAD_OFFICE_ADMIN", "BRANCH_MANAGER", "SALES_STAFF", "DELIVERY_STAFF");
        return orderService.transitionOrderStatusByStaff(
                orderId,
                request.toStatus(),
                request.note(),
                principal.actorId(),
                principal.globalAccess(),
                principal.authorizedBranchIds());
    }

    @PostMapping("/api/v1/admin/orders/{orderId}/reassign-branch")
    public OrderDetailDto reassignOrderBranch(
            @PathVariable UUID orderId,
            @Valid @RequestBody ReassignOrderBranchRequest request) {
        FlowerChainPrincipal principal = branchGuard.requireGlobalHeadOfficeAccess();
        return orderService.reassignOrderBranch(
                orderId, request.newProcessingBranchId(), request.reason(), principal.actorId());
    }
}
