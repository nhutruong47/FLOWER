package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.exc.MismatchedInputException;
import com.flowerchain.order.web.OrderController.OrderItemRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;

/**
 * TEST-036 (quantity part): the application's JSON mapper refuses a fractional quantity instead of reading 1.5 as 1
 * (BUG-019, FR-021). It uses the mapper configured from application.yml.
 */
@JsonTest
class JsonQuantityCoercionTest {

    private static final String PRODUCT = "\"productId\":\"6f0b8c1e-6a51-4c55-9d43-0d4f6f6c1a01\"";

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void test036_aFractionalQuantityIsRefused() {
        assertThatThrownBy(() -> objectMapper.readValue("{" + PRODUCT + ",\"quantity\":1.5}", OrderItemRequest.class))
                .isInstanceOf(MismatchedInputException.class);
        assertThatThrownBy(() -> objectMapper.readValue("{" + PRODUCT + ",\"quantity\":2.0}", OrderItemRequest.class))
                .isInstanceOf(MismatchedInputException.class);
    }

    @Test
    void test036_aWholeQuantityIsStillRead() throws Exception {
        assertThat(objectMapper.readValue("{" + PRODUCT + ",\"quantity\":2}", OrderItemRequest.class).quantity())
                .isEqualTo(2);
    }
}
