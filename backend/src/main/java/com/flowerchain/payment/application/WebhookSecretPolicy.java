package com.flowerchain.payment.application;

import java.nio.charset.StandardCharsets;
import java.util.Set;

/**
 * The payment webhook secret signs and checks every payment webhook (REQ-009), so it must come from the environment
 * ({@code FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET}) and be long enough for HMAC-SHA256. There is no default: a value
 * written in the repository could sign webhooks for any server started without the variable and mark orders as paid
 * (BUG-022). The backend refuses to start without a usable secret. No message here contains the secret.
 */
public final class WebhookSecretPolicy {

    /** 256 bits, the output size of SHA-256 (RFC 2104 recommends a key at least that long). */
    public static final int MIN_BYTES = 32;

    /** Values published in this repository at some point; they must never sign a webhook. */
    private static final Set<String> PUBLISHED = Set.of(
            "dev-only-placeholder-webhook-secret-change-in-env",
            "replace_with_32_byte_hmac_secret");

    private WebhookSecretPolicy() {}

    /** Returns the secret unchanged, or throws {@link IllegalStateException} so that the application does not start. */
    public static String requireUsable(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET is not set. Set it to a random value of"
                    + " at least " + MIN_BYTES + " bytes; the backend has no default (BUG-022).");
        }
        if (!secret.equals(secret.strip())) {
            throw new IllegalStateException("FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET starts or ends with whitespace. Set it"
                    + " to a random value of at least " + MIN_BYTES + " bytes with nothing around it (BUG-022).");
        }
        if (PUBLISHED.contains(secret)) {
            throw new IllegalStateException("FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET holds a value published in the"
                    + " repository. Set it to a random value of at least " + MIN_BYTES + " bytes (BUG-022).");
        }
        if (secret.getBytes(StandardCharsets.UTF_8).length < MIN_BYTES) {
            throw new IllegalStateException("FLOWERCHAIN_PAYMENT_WEBHOOK_SECRET is shorter than " + MIN_BYTES
                    + " bytes. Set it to a random value of at least " + MIN_BYTES + " bytes (BUG-022).");
        }
        return secret;
    }
}
