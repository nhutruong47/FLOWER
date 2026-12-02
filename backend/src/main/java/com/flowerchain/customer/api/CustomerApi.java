package com.flowerchain.customer.api;

import java.util.UUID;

public interface CustomerApi {

    CustomerDto getActiveCustomerOrThrow(UUID customerId);

    default CustomerDto getCustomerOrThrow(UUID customerId) {
        return getActiveCustomerOrThrow(customerId);
    }
}
