package com.flowerchain.payment.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** One redirect of a customer to an online payment gateway (TASK-045). */
@Entity
@Table(name = "payment_checkout_sessions")
public class PaymentCheckoutSessionEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "order_id", nullable = false, updatable = false)
    private UUID orderId;

    @Column(name = "provider", nullable = false, updatable = false, length = 32)
    private String provider;

    @Column(name = "provider_reference", nullable = false, updatable = false, length = 32)
    private String providerReference;

    @Column(name = "amount", nullable = false, updatable = false, precision = 19, scale = 2)
    private BigDecimal amount;

    @Column(name = "currency_code", nullable = false, updatable = false, length = 3)
    private String currencyCode;

    @Column(name = "status", nullable = false, length = 16)
    private String status;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected PaymentCheckoutSessionEntity() {}

    public PaymentCheckoutSessionEntity(
            UUID id,
            UUID orderId,
            String provider,
            String providerReference,
            BigDecimal amount,
            String currencyCode,
            Instant expiresAt,
            Instant now) {
        this.id = id;
        this.orderId = orderId;
        this.provider = provider;
        this.providerReference = providerReference;
        this.amount = amount;
        this.currencyCode = currencyCode;
        this.status = "OPEN";
        this.expiresAt = expiresAt;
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

    public String getProviderReference() {
        return providerReference;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getCurrencyCode() {
        return currencyCode;
    }

    public String getStatus() {
        return status;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    /** PAID is final; a later FAILED notification for the same session never downgrades it. */
    public void recordOutcome(String outcomeStatus, Instant now) {
        if ("PAID".equals(this.status)) {
            return;
        }
        this.status = outcomeStatus;
        this.updatedAt = now;
    }
}
