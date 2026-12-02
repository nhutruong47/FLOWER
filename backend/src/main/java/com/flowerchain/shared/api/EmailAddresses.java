package com.flowerchain.shared.api;

import java.util.Locale;

/**
 * One way to normalise an email address for customer and staff accounts: trimmed and lower-cased with
 * {@link Locale#ROOT}, so the result does not depend on the server's language (a Turkish locale would turn "I" into a
 * dotless "ı").
 */
public final class EmailAddresses {

    /** The length of the {@code email} columns ({@code varchar(255)}), counted as PostgreSQL counts characters. */
    public static final int MAX_LENGTH = 255;

    private EmailAddresses() {}

    public static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    /**
     * Normalises an address that is about to be stored. Lower-casing can make it longer ("İ" becomes "i" plus a
     * combining dot), so the stored length is checked again here and refused with 400, not 500 (BUG-016).
     */
    public static String normalizeForNewAccount(String email) {
        String normalized = normalize(email);
        if (normalized.codePointCount(0, normalized.length()) > MAX_LENGTH) {
            throw FlowerChainException.badRequest(
                    "EMAIL_TOO_LONG", "The email address is longer than " + MAX_LENGTH + " characters.");
        }
        return normalized;
    }
}
