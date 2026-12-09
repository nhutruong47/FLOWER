package com.flowerchain.payment.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "payments")
public class PaymentEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "order_id", nullable = false)
    private UUID orderId;

    @Column(name = "provider", nullable = false, length = 32)
    private String provider;

    @Column(name = "payment_method", nullable = false, length = 32)
    private String paymentMethod;

    @Column(name = "provider_transaction_id", length = 128)
    private String providerTransactionId;

    @Column(name = "status", nullable = false, length = 24)
    private String status;

    @Column(name = "amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency_code", nullable = false, length = 3)
    private String currencyCode;

    @Column(name = "captured_at")
    private Instant capturedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PaymentEntity() {}

    public PaymentEntity(
            UUID id,
            UUID orderId,
            String provider,
            String paymentMethod,
            String providerTransactionId,
            String status,
            BigDecimal amount,
            String currencyCode,
            Instant capturedAt,
            Instant now) {
        this.id = id;
        this.orderId = orderId;
        this.provider = provider;
        this.paymentMethod = paymentMethod;
        this.providerTransactionId = providerTransactionId;
        this.status = status;
        this.amount = amount;
        this.currencyCode = currencyCode;
        this.capturedAt = capturedAt;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public UUID getOrderId() {
        return orderId;
    }

    public String getProvider() {
        return provider;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public String getProviderTransactionId() {
        return providerTransactionId;
    }

    public String getStatus() {
        return status;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getCurrencyCode() {
        return currencyCode;
    }

    public Instant getCapturedAt() {
        return capturedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void markCaptured(Instant now) {
        this.status = "CAPTURED";
        this.capturedAt = now;
        this.updatedAt = now;
    }

    public void markRefunded(Instant now) {
        this.status = "REFUNDED";
        this.updatedAt = now;
    }

    /**
     * Money was captured on this transaction after the order was already paid or cancelled. The capture is kept
     * so that staff can refund it (B25); it never pays the order.
     */
    public void markNeedsRefund(Instant now) {
        this.status = "NEEDS_REFUND";
        this.capturedAt = now;
        this.updatedAt = now;
    }
}
