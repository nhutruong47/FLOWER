package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.flowerchain.shared.api.EmailAddresses;
import com.flowerchain.shared.api.FlowerChainException;
import java.util.Locale;
import org.junit.jupiter.api.Test;

/**
 * TEST-035 (normalisation part): an email is trimmed and lower-cased the same way on every server, and the stored
 * form is checked against the 255-character column after lower-casing (BUG-016, FR-002).
 */
class EmailNormalizationTest {

    /** A well-formed address of exactly {@code length} characters. */
    private static String email(int length) {
        int lastLabel = length - 64 - 1 - (63 + 1 + 63 + 1) - 3;
        return "q".repeat(64) + "@" + "a".repeat(63) + "." + "b".repeat(63) + "." + "c".repeat(lastLabel) + ".vn";
    }

    @Test
    void test035_anEmailIsTrimmedAndLowerCased() {
        assertThat(EmailAddresses.normalize("  Hoa.Nguyen@Example.TEST ")).isEqualTo("hoa.nguyen@example.test");
        assertThat(EmailAddresses.normalizeForNewAccount(email(255))).hasSize(255);
    }

    @Test
    void test035_theResultDoesNotDependOnTheServerLanguage() {
        Locale before = Locale.getDefault();
        try {
            Locale.setDefault(Locale.forLanguageTag("tr-TR"));
            assertThat(EmailAddresses.normalize("INFO@SHOP.TEST")).isEqualTo("info@shop.test");
        } finally {
            Locale.setDefault(before);
        }
    }

    @Test
    void test035_anEmailThatGrowsPastTheColumnWhenLowerCasedIsRefused() {
        // "İ" (U+0130) lower-cases to "i" plus a combining dot: 255 characters become 256.
        String grows = "İ" + email(255).substring(1);
        assertThat(grows).hasSize(255);
        assertThatThrownBy(() -> EmailAddresses.normalizeForNewAccount(grows))
                .isInstanceOfSatisfying(FlowerChainException.class,
                        e -> assertThat(e.getErrorCode()).isEqualTo("EMAIL_TOO_LONG"));
        // Login only looks the address up, so it never refuses for length.
        assertThat(EmailAddresses.normalize(grows)).hasSize(256);
    }
}
