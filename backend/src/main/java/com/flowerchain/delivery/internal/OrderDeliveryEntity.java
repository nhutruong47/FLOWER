package com.flowerchain.delivery.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "order_deliveries")
public class OrderDeliveryEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "order_id", nullable = false, unique = true)
    private UUID orderId;

    @Column(name = "branch_id", nullable = false)
    private UUID branchId;

    @Column(name = "fulfilment_type", nullable = false, length = 16)
    private String fulfilmentType;

    @Column(name = "assigned_delivery_staff_id")
    private UUID assignedDeliveryStaffId;

    @Column(name = "courier_name", length = 150)
    private String courierName;

    @Column(name = "tracking_reference", length = 128)
    private String trackingReference;

    @Column(name = "handover_note", length = 500)
    private String handoverNote;

    @Column(name = "dispatched_at")
    private Instant dispatchedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected OrderDeliveryEntity() {}

    public OrderDeliveryEntity(
            UUID id,
            UUID orderId,
            UUID branchId,
            String fulfilmentType,
            UUID assignedDeliveryStaffId,
            String courierName,
            String trackingReference,
            String handoverNote,
            Instant dispatchedAt,
            Instant completedAt,
            Instant now) {
        this.id = id;
        this.orderId = orderId;
        this.branchId = branchId;
        this.fulfilmentType = fulfilmentType;
        this.assignedDeliveryStaffId = assignedDeliveryStaffId;
        this.courierName = courierName;
        this.trackingReference = trackingReference;
        this.handoverNote = handoverNote;
        this.dispatchedAt = dispatchedAt;
        this.completedAt = completedAt;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public UUID getId() {
        return id;
    }

    public UUID getOrderId() {
        return orderId;
    }

    public UUID getBranchId() {
        return branchId;
    }

    public String getFulfilmentType() {
        return fulfilmentType;
    }

    public UUID getAssignedDeliveryStaffId() {
        return assignedDeliveryStaffId;
    }

    public String getCourierName() {
        return courierName;
    }

    public String getTrackingReference() {
        return trackingReference;
    }

    public String getHandoverNote() {
        return handoverNote;
    }

    public Instant getDispatchedAt() {
        return dispatchedAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void updateTracking(
            UUID branchId,
            String fulfilmentType,
            UUID assignedDeliveryStaffId,
            String courierName,
            String trackingReference,
            String handoverNote,
            Instant now) {
        this.branchId = branchId;
        this.fulfilmentType = fulfilmentType;
        this.assignedDeliveryStaffId = assignedDeliveryStaffId;
        this.courierName = courierName;
        this.trackingReference = trackingReference;
        this.handoverNote = handoverNote;
        this.updatedAt = now;
    }

    /** Records a courier booked through a courier API; keeps the assigned staff member and handover note. */
    public void recordCourierBooking(String courierName, String trackingReference, Instant now) {
        this.courierName = courierName;
        this.trackingReference = trackingReference;
        this.updatedAt = now;
    }

    public void markDispatched(Instant now) {
        if (this.dispatchedAt == null) {
            this.dispatchedAt = now;
        }
        this.updatedAt = now;
    }

    public void markCompleted(Instant now) {
        if (this.completedAt == null) {
            this.completedAt = now;
        }
        this.updatedAt = now;
    }
}
