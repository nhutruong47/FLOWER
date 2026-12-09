package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.order.api.OrderApi;
import com.flowerchain.payment.application.PaymentService;
import com.flowerchain.payment.application.WebhookSecretPolicy;
import com.flowerchain.payment.internal.PaymentRefundRepository;
import com.flowerchain.payment.internal.PaymentRepository;
import com.flowerchain.payment.internal.PaymentWebhookEventRepository;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.transaction.support.TransactionOperations;

/**
 * TEST-044: the payment webhook secret has no default in the repository, and the backend refuses to start with a
 * missing, short or published secret, so nobody who has read the repository can sign a webhook (BUG-022). REQ-009,
 * REQ-010.
 */
class WebhookSecretPolicyTest {

    private static final String PLACEHOLDER = "dev-only-placeholder-webhook-secret-change-in-env";

    private static PaymentService paymentService(String secret) {
        return new PaymentService(mock(PaymentRepository.class), mock(PaymentWebhookEventRepository.class),
                mock(PaymentRefundRepository.class), mock(OrderApi.class), mock(AuditApi.class), new ObjectMapper(),
                mock(ApplicationEventPublisher.class), Clock.systemUTC(), TransactionOperations.withoutTransaction(),
                secret, false);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", PLACEHOLDER, " " + PLACEHOLDER + " ", "replace_with_32_byte_hmac_secret",
            "test-webhook-secret-key", "0123456789abcdef0123456789abcde"})
    void test044_aMissingPublishedOrShortSecretIsRefused(String secret) {
        assertThatThrownBy(() -> WebhookSecretPolicy.requireUsable(secret))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET")
                .satisfies(e -> {
                    if (!secret.isBlank()) {
                        assertThat(e.getMessage()).doesNotContain(secret.strip());
                    }
                });
        assertThatThrownBy(() -> WebhookSecretPolicy.requireUsable(null)).isInstanceOf(IllegalStateException.class);
    }

    /** The accepted secrets are made at run time: one written here would be a published value. */
    @Test
    void test044_aRandomSecretOf32BytesOrMoreIsAccepted() {
        String exactly32 = TestSecrets.randomHex(16);
        assertThat(exactly32).hasSize(32);
        assertThat(WebhookSecretPolicy.requireUsable(exactly32)).isEqualTo(exactly32);
        // 11 three-byte Vietnamese letters are 33 bytes although only 11 characters.
        String vietnamese = TestSecrets.randomVietnameseLetters(11);
        assertThat(vietnamese.getBytes(StandardCharsets.UTF_8)).hasSize(33);
        assertThat(WebhookSecretPolicy.requireUsable(vietnamese)).isEqualTo(vietnamese);
        String runLocalShape = TestSecrets.randomWebhookSecret();
        assertThat(WebhookSecretPolicy.requireUsable(runLocalShape)).isEqualTo(runLocalShape);
    }

    /** Spaces at either end would count toward the 32 bytes and become part of the key, so they are refused. */
    @Test
    void test044_aSecretWithWhitespaceAroundItIsRefused() {
        String secret = TestSecrets.randomWebhookSecret();
        for (String padded : new String[] {" " + secret, secret + " ", "\t" + secret, secret + "\n"}) {
            assertThatThrownBy(() -> WebhookSecretPolicy.requireUsable(padded))
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("whitespace")
                    .satisfies(e -> assertThat(e.getMessage()).doesNotContain(secret));
        }
    }

    @Test
    void test044_thePaymentServiceCannotBeCreatedWithThePublishedPlaceholder() {
        assertThatThrownBy(() -> paymentService(PLACEHOLDER)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> paymentService("")).isInstanceOf(IllegalStateException.class);
        PaymentService service = paymentService(TestSecrets.randomWebhookSecret());
        assertThat(service.computeHmacSignature("{}")).startsWith("sha256=");
    }

    /** The configuration and the Compose file hold no default value that could sign a webhook. */
    @Test
    void test044_noDefaultSecretIsWrittenInTheConfiguration() throws IOException {
        String applicationYml = Files.readString(Path.of("src/main/resources/application.yml"));
        assertThat(applicationYml).contains("webhook-secret: ${FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET:}");
        assertThat(applicationYml).doesNotContain(PLACEHOLDER);
        String compose = Files.readString(Path.of("../infra/docker-compose.yml"));
        assertThat(compose).contains("FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET: ${FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET:?");
        assertThat(compose).doesNotContain(PLACEHOLDER);
    }
}
