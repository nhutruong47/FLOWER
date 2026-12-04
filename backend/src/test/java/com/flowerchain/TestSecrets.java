package com.flowerchain;

import java.security.SecureRandom;
import java.util.HexFormat;

/**
 * Secrets for tests, made when the tests run. A secret written in the repository is a published value, so no test
 * writes one that {@code WebhookSecretPolicy} would accept (BUG-022).
 */
final class TestSecrets {

    private static final SecureRandom RANDOM = new SecureRandom();

    private TestSecrets() {}

    /** Random bytes as lowercase hex: {@code bytes} bytes give twice as many characters. */
    static String randomHex(int bytes) {
        byte[] value = new byte[bytes];
        RANDOM.nextBytes(value);
        return HexFormat.of().formatHex(value);
    }

    /** A webhook secret of 64 hex characters, the same shape as the one {@code run-local.bat} makes. */
    static String randomWebhookSecret() {
        return randomHex(32);
    }

    /** {@code letters} random Vietnamese letters from U+1EA0 to U+1EF9, each 3 bytes in UTF-8. */
    static String randomVietnameseLetters(int letters) {
        StringBuilder text = new StringBuilder(letters);
        for (int index = 0; index < letters; index++) {
            text.appendCodePoint(0x1EA0 + RANDOM.nextInt(0x1EF9 - 0x1EA0 + 1));
        }
        return text.toString();
    }
}
