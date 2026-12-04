package com.flowerchain.shared.api.validation;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * The text holds no Unicode text-direction controls: the embeddings and overrides U+202A to U+202E and the isolates
 * U+2066 to U+2069. Staff screens and the audit trail show names, addresses, reasons and notes as they were stored,
 * and these invisible characters make the text after them display in another order, so a name or a reason can be
 * made to read as something else (BUG-031). The owner chose to refuse them rather than remove them (B27 d). It is
 * on every text field of a request body except passwords; {@code BidiControlCharactersTest} finds the request bodies
 * by reflection and fails on a text field without it. The direction marks U+200E, U+200F and U+061C do not
 * override anything and are left alone, as are right-to-left letters. A null value is valid.
 */
@Documented
@Constraint(validatedBy = NoBidiControls.Validator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface NoBidiControls {

    String message() default "must not contain text-direction control characters";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<NoBidiControls, CharSequence> {

        @Override
        public boolean isValid(CharSequence text, ConstraintValidatorContext context) {
            if (text == null) {
                return true;
            }
            for (int i = 0; i < text.length(); i++) {
                if (isBidiControl(text.charAt(i))) {
                    return false;
                }
            }
            return true;
        }

        /** All nine are in the Basic Multilingual Plane, so checking UTF-16 units one by one is exact. */
        static boolean isBidiControl(char c) {
            return (c >= '\u202A' && c <= '\u202E') || (c >= '\u2066' && c <= '\u2069');
        }
    }
}
