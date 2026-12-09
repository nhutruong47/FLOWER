package com.flowerchain.shared.api;

/**
 * Tells the order module whether online checkout can be offered, without the order module depending on the
 * payment module (which sits above it). Implemented by the payment module (REQ-020, TASK-044).
 */
public interface OnlinePaymentAvailability {

    /** True when at least one online gateway (or the explicitly enabled dev sandbox) can take a payment. */
    boolean isOnlinePaymentAvailable();
}
