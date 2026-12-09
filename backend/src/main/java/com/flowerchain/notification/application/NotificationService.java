package com.flowerchain.notification.application;

import com.flowerchain.notification.api.NotificationApi;
import com.flowerchain.notification.internal.NotificationEntity;
import com.flowerchain.notification.internal.NotificationRepository;
import com.flowerchain.order.api.OrderApi.OrderPlacedEvent;
import com.flowerchain.order.api.OrderApi.OrderStatusChangedEvent;
import com.flowerchain.payment.api.PaymentApi.PaymentNeedsRefundEvent;
import com.flowerchain.payment.api.PaymentApi.PaymentVerifiedEvent;
import com.flowerchain.shared.api.PageResponse;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService implements NotificationApi {

    private final NotificationRepository notificationRepository;
    private final Clock clock;

    public NotificationService(NotificationRepository notificationRepository, Clock clock) {
        this.notificationRepository = notificationRepository;
        this.clock = clock;
    }

    @EventListener
    @Transactional
    public void onOrderPlaced(OrderPlacedEvent event) {
        Instant now = Instant.now(clock);
        notificationRepository.save(new NotificationEntity(
                UUID.randomUUID(),
                "BRANCH_STAFF",
                event.processingBranchId(),
                null,
                event.orderId(),
                "ORDER_PLACED",
                "New " + event.fulfilmentType() + " Order " + event.orderNumber(),
                "New order " + event.orderNumber() + " allocated to branch for " + event.totalAmount() + " VND.",
                now));

        notificationRepository.save(new NotificationEntity(
                UUID.randomUUID(),
                "CUSTOMER",
                event.processingBranchId(),
                event.customerId(),
                event.orderId(),
                "ORDER_PLACED",
                "Order " + event.orderNumber() + " Received",
                "Your order " + event.orderNumber() + " has been placed and assigned to our branch.",
                now));
    }

    @EventListener
    @Transactional
    public void onOrderStatusChanged(OrderStatusChangedEvent event) {
        Instant now = Instant.now(clock);
        notificationRepository.save(new NotificationEntity(
                UUID.randomUUID(),
                "CUSTOMER",
                event.processingBranchId(),
                event.customerId(),
                event.orderId(),
                "ORDER_STATUS_CHANGED",
                "Order " + event.orderNumber() + " is now " + event.toStatus(),
                "Your order status changed from " + event.fromStatus() + " to " + event.toStatus() + ".",
                now));
    }

    @EventListener
    @Transactional
    public void onPaymentVerified(PaymentVerifiedEvent event) {
        Instant now = Instant.now(clock);
        // BUG-044: scoped to the processing branch; a notification without a branch is shown to every branch.
        notificationRepository.save(new NotificationEntity(
                UUID.randomUUID(),
                "BRANCH_STAFF",
                event.processingBranchId(),
                null,
                event.orderId(),
                "PAYMENT_VERIFIED",
                "Payment Verified for Order",
                "Verified payment transaction " + event.providerTransactionId() + " (" + event.amount() + " " + event.currencyCode() + ").",
                now));
    }

    /** Tells the processing branch that a capture must be refunded (security review of TASK-044, finding #3). */
    @EventListener
    @Transactional
    public void onPaymentNeedsRefund(PaymentNeedsRefundEvent event) {
        Instant now = Instant.now(clock);
        notificationRepository.save(new NotificationEntity(
                UUID.randomUUID(),
                "BRANCH_STAFF",
                event.processingBranchId(),
                null,
                event.orderId(),
                "PAYMENT_NEEDS_REFUND",
                "Refund needed for order " + event.orderNumber(),
                "A payment of " + event.amount() + " " + event.currencyCode() + " via " + event.provider()
                        + " arrived after the order was already paid or cancelled. Refund it to the customer.",
                now));
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> listCustomerNotifications(UUID customerId, int page, int size) {
        List<NotificationDto> items = notificationRepository.findByCustomerIdOrderByCreatedAtDesc(customerId).stream()
                .map(this::toDto)
                .toList();
        return PageResponse.of(items, page, size);
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> listBranchNotifications(Set<UUID> effectiveBranchIds, int page, int size) {
        List<NotificationDto> items = notificationRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(n -> "BRANCH_STAFF".equals(n.getRecipientType()))
                .filter(n -> n.getBranchId() == null || effectiveBranchIds.contains(n.getBranchId()))
                .map(this::toDto)
                .toList();
        return PageResponse.of(items, page, size);
    }

    private NotificationDto toDto(NotificationEntity e) {
        return new NotificationDto(
                e.getId(),
                e.getRecipientType(),
                e.getBranchId(),
                e.getCustomerId(),
                e.getOrderId(),
                e.getEventType(),
                e.getTitle(),
                e.getMessage(),
                e.isRead(),
                e.getCreatedAt());
    }
}
