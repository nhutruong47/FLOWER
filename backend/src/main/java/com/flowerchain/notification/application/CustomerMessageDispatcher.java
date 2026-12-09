package com.flowerchain.notification.application;

import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.customer.api.CustomerDto;
import com.flowerchain.notification.internal.ExternalNotificationGateway;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.order.api.OrderApi.OrderForPaymentDto;
import com.flowerchain.order.api.OrderApi.OrderPlacedEvent;
import com.flowerchain.order.api.OrderApi.OrderStatusChangedEvent;
import com.flowerchain.payment.api.PaymentApi.PaymentVerifiedEvent;
import jakarta.annotation.PreDestroy;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends the customer an email (Resend) and a Zalo ZNS message for the order events they care about (TASK-044).
 *
 * <p>Runs only after the business transaction has committed, and on a background thread, so a slow or failing
 * provider can never delay or roll back an order, a payment or a status change. In-app notifications are still
 * written by {@link NotificationService}; these messages are best-effort extras and are not retried.
 */
@Component
public class CustomerMessageDispatcher {

    private static final Logger log = LoggerFactory.getLogger(CustomerMessageDispatcher.class);
    private static final Map<String, String> STATUS_TEXT = Map.of(
            "OUT_FOR_DELIVERY", "Đang giao hàng",
            "READY_FOR_PICKUP", "Sẵn sàng nhận tại cửa hàng",
            "COMPLETED", "Đã hoàn tất",
            "CANCELLED", "Đã hủy");

    private final ExternalNotificationGateway gateway;
    private final CustomerApi customerApi;
    private final OrderApi orderApi;
    /**
     * Bounded (security review of TASK-044, finding #14): two sender threads and a queue of 500 messages. When a
     * provider is slow and the queue is full, new messages are dropped with a warning instead of piling up threads.
     */
    private final ExecutorService executor = new ThreadPoolExecutor(
            2, 2, 60, TimeUnit.SECONDS, new ArrayBlockingQueue<>(500),
            Thread.ofVirtual().name("customer-message-", 0).factory(),
            new ThreadPoolExecutor.AbortPolicy());

    public CustomerMessageDispatcher(ExternalNotificationGateway gateway, CustomerApi customerApi, OrderApi orderApi) {
        this.gateway = gateway;
        this.customerApi = customerApi;
        this.orderApi = orderApi;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onOrderPlaced(OrderPlacedEvent event) {
        String amount = formatVnd(event.totalAmount());
        submit(event.customerId(), "order-placed:" + event.orderId(), customer -> new Message(
                "Đã nhận đơn " + event.orderNumber(),
                "Chào " + customer.fullName() + ",\n\nFlowerChain đã nhận đơn " + event.orderNumber()
                        + " (" + amount + "). Chúng tôi sẽ báo khi đơn được giao.\n\nCảm ơn bạn đã đặt hoa.",
                Map.of("order_code", event.orderNumber(), "customer_name", customer.fullName(),
                        "status", "Đã nhận đơn", "amount", amount)));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onOrderStatusChanged(OrderStatusChangedEvent event) {
        String statusText = STATUS_TEXT.get(event.toStatus());
        if (statusText == null) {
            return;
        }
        submit(event.customerId(), "order-status:" + event.orderId() + ":" + event.toStatus(), customer -> new Message(
                "Đơn " + event.orderNumber() + ": " + statusText,
                "Chào " + customer.fullName() + ",\n\nĐơn " + event.orderNumber() + " của bạn: " + statusText + ".",
                Map.of("order_code", event.orderNumber(), "customer_name", customer.fullName(),
                        "status", statusText, "amount", "-")));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onPaymentVerified(PaymentVerifiedEvent event) {
        if (!anyChannelEnabled()) {
            return;
        }
        OrderForPaymentDto order;
        try {
            order = orderApi.getOrderForPaymentOrThrow(event.orderId());
        } catch (RuntimeException ex) {
            return;
        }
        String amount = formatVnd(event.amount());
        submit(order.customerId(), "payment:" + event.paymentId(), customer -> new Message(
                "Đã nhận thanh toán đơn " + order.orderNumber(),
                "Chào " + customer.fullName() + ",\n\nFlowerChain đã nhận " + amount + " cho đơn "
                        + order.orderNumber() + ". Đơn đã được xác nhận.",
                Map.of("order_code", order.orderNumber(), "customer_name", customer.fullName(),
                        "status", "Đã thanh toán", "amount", amount)));
    }

    record Message(String subject, String text, Map<String, String> znsData) {}

    interface MessageFactory {
        Message create(CustomerDto customer);
    }

    private boolean anyChannelEnabled() {
        return gateway.isEmailEnabled() || gateway.isZaloZnsEnabled();
    }

    private void submit(UUID customerId, String trackingId, MessageFactory factory) {
        if (customerId == null || !anyChannelEnabled()) {
            return;
        }
        try {
            executor.execute(() -> {
                try {
                    CustomerDto customer = customerApi.getCustomerOrThrow(customerId);
                    Message message = factory.create(customer);
                    gateway.sendEmail(customer.email(), message.subject(), message.text());
                    gateway.sendZaloZns(customer.phone(), trackingId, message.znsData());
                } catch (RuntimeException ex) {
                    log.warn("Customer message {} not sent: {}", trackingId, ex.getClass().getSimpleName());
                }
            });
        } catch (RejectedExecutionException ex) {
            log.warn("Customer message {} dropped: the send queue is full", trackingId);
        }
    }

    static String formatVnd(String amount) {
        try {
            NumberFormat format = NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN"));
            return format.format(new BigDecimal(amount).longValue()) + " ₫";
        } catch (RuntimeException ex) {
            return amount + " ₫";
        }
    }

    @PreDestroy
    void shutdown() {
        executor.shutdown();
    }
}
