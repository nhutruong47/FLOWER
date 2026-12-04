package com.flowerchain.shared.api;

import java.nio.charset.StandardCharsets;

/**
 * bcrypt reads at most 72 bytes of a password. Since Spring Security 6.4.4 (CVE-2025-22228) the encoder refuses a
 * longer password with {@link IllegalArgumentException}, while {@code matches} still compares only the first 72
 * bytes. These checks keep both cases out of the encoder (BUG-020, BUG-028).
 */
public final class PasswordLimits {

    public static final int MAX_BCRYPT_BYTES = 72;

    private PasswordLimits() {}

    public static boolean fitsBcrypt(String rawPassword) {
        return rawPassword != null && rawPassword.getBytes(StandardCharsets.UTF_8).length <= MAX_BCRYPT_BYTES;
    }

    /** For a password that is about to be hashed: refused with 400 instead of the encoder's 500. */
    public static void requireFitsBcrypt(String rawPassword) {
        if (!fitsBcrypt(rawPassword)) {
            throw FlowerChainException.badRequest(
                    "PASSWORD_TOO_LONG", "The password is longer than " + MAX_BCRYPT_BYTES + " bytes in UTF-8.");
        }
    }
}
