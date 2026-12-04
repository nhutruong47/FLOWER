package com.flowerchain.shared.api;

import java.nio.charset.StandardCharsets;

/**
 * bcrypt reads at most 72 bytes of a password. Up to Spring Security 6.4.3 a longer password was hashed and matched
 * on its first 72 bytes only (CVE-2025-22228). Since 6.4.4 the encoder refuses to hash it with
 * {@link IllegalArgumentException} and no longer matches it. These checks keep such a password away from the encoder,
 * so that registration answers 400 instead of 500 and a login with it is an ordinary failed login (BUG-020, BUG-028).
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
