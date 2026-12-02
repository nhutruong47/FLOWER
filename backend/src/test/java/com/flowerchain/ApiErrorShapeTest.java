package com.flowerchain;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.customer.application.CustomerService;
import com.flowerchain.customer.web.StorefrontCustomerController;
import com.flowerchain.order.application.OrderService;
import com.flowerchain.order.web.OrderController;
import com.flowerchain.shared.api.BranchAuthorizationGuard;
import com.flowerchain.shared.api.IdempotencyExecutor;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * TEST-039: over HTTP, with the application's own MVC setup, a refused field comes back as the documented
 * {@code VALIDATION_FAILED} Problem with a message per field, and a missing Idempotency-Key as
 * {@code IDEMPOTENCY_KEY_REQUIRED} (BUG-027). Unreadable JSON and fractional quantities stay 400, never 500.
 * Security filters are left out: this test is about the error body, not about who may call the endpoint.
 */
@WebMvcTest(controllers = {StorefrontCustomerController.class, OrderController.class})
@AutoConfigureMockMvc(addFilters = false)
class ApiErrorShapeTest {

    private static final String REGISTER = "/api/v1/storefront/auth/register";
    private static final String QUOTE = "/api/v1/storefront/orders/quote";
    private static final String COD = "/api/v1/storefront/orders/cod";
    private static final String PRODUCT = "6f0b8c1e-6a51-4c55-9d43-0d4f6f6c1a01";

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private CustomerService customerService;

    @MockitoBean
    private OrderService orderService;

    @MockitoBean
    private BranchApi branchApi;

    @MockitoBean
    private BranchAuthorizationGuard branchGuard;

    @MockitoBean
    private IdempotencyExecutor idempotencyExecutor;

    private ResultActions postJson(String path, String json) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static String register(String email, String password, String fullName) {
        return "{\"email\":\"" + email + "\",\"password\":\"" + password + "\",\"fullName\":\"" + fullName
                + "\",\"phone\":\"0912345678\"}";
    }

    private static ResultActions expectValidationFailed(ResultActions result) throws Exception {
        return result.andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.type").value("https://flowerchain.com/problems/validation-failed"))
                .andExpect(jsonPath("$.requestId").isNotEmpty());
    }

    @Test
    void test039_anOverLongEmailIsReportedOnTheEmailField() throws Exception {
        String email = "a".repeat(64) + "@" + "b".repeat(63) + "." + "c".repeat(63) + "." + "d".repeat(58) + ".test";
        expectValidationFailed(postJson(REGISTER, register(email, "Hoa#2026dev", "Lê Hoa")))
                .andExpect(jsonPath("$.errors.email").value("size must be between 0 and 255"));
    }

    @Test
    void test039_anInvisibleNameAndAnOverLongPasswordAreReportedWithTheirOwnMessages() throws Exception {
        expectValidationFailed(postJson(REGISTER,
                        register("hoa@example.test", "ồ".repeat(25), "\\u200B\\u200B")))
                .andExpect(jsonPath("$.errors.fullName").value("must contain at least 2 visible characters"))
                .andExpect(jsonPath("$.errors.password").value("must be at most 72 bytes in UTF-8"));
    }

    @Test
    void test039_aMissingIdempotencyKeyHasItsOwnCode() throws Exception {
        postJson(COD, "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("IDEMPOTENCY_KEY_REQUIRED"));
    }

    @Test
    void test039_unreadableJsonAndFractionalQuantitiesStay400() throws Exception {
        String quote = "{\"fulfilmentType\":\"PICKUP\",\"items\":[{\"productId\":\"" + PRODUCT + "\",\"quantity\":1.5}]}";
        postJson(QUOTE, quote)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.detail").value(startsWith("Failed to read request")));
        postJson(REGISTER, "{\"email\":")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$", hasKey("detail")));
    }

    @Test
    void test039_otherSpringMvcErrorsKeepTheirOwn4xxStatus() throws Exception {
        mvc.perform(post(REGISTER).contentType(MediaType.TEXT_PLAIN).content("hoa@example.test"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.status").value(415));
        postJson("/api/v1/storefront/orders/not-a-uuid/cancel", "{\"reason\":\"Đổi ý\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }
}
