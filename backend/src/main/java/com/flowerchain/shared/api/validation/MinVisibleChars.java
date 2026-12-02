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
 * The text has at least {@link #value()} visible characters. Spaces, invisible characters (such as the zero-width
 * space or a Hangul filler) and combining marks on their own do not count, because the services trim text before
 * storing it and {@code @Size(min = …)} counts them (BUG-018). A null value is valid; combine with {@code @NotBlank}.
 */
@Documented
@Constraint(validatedBy = MinVisibleChars.Validator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface MinVisibleChars {

    int value();

    String message() default "must contain at least {value} visible characters";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<MinVisibleChars, CharSequence> {

        private int minimum;

        @Override
        public void initialize(MinVisibleChars annotation) {
            this.minimum = annotation.value();
        }

        @Override
        public boolean isValid(CharSequence text, ConstraintValidatorContext context) {
            if (text == null) {
                return true;
            }
            int visible = 0;
            for (int i = 0; i < text.length() && visible < minimum; ) {
                int codePoint = Character.codePointAt(text, i);
                if (isVisible(codePoint)) {
                    visible++;
                }
                i += Character.charCount(codePoint);
            }
            return visible >= minimum;
        }

        /**
         * A base character someone can see. Not counted: spaces; control, format (zero-width, bidi), surrogate,
         * private-use and unassigned code points; combining marks, which belong to the letter before them (so a
         * decomposed "ê" counts once); and the letters and symbols that render as blank (Hangul fillers, the blank
         * Braille cell). Variation selectors and the other default-ignorable marks are combining marks or format
         * characters, so they are covered too.
         */
        private static boolean isVisible(int codePoint) {
            if (Character.isWhitespace(codePoint) || Character.isSpaceChar(codePoint)) {
                return false;
            }
            if (codePoint == 0x115F || codePoint == 0x1160 || codePoint == 0x3164 || codePoint == 0xFFA0
                    || codePoint == 0x2800) {
                return false;
            }
            return switch (Character.getType(codePoint)) {
                case Character.CONTROL, Character.FORMAT, Character.SURROGATE, Character.PRIVATE_USE,
                        Character.UNASSIGNED, Character.NON_SPACING_MARK, Character.COMBINING_SPACING_MARK,
                        Character.ENCLOSING_MARK -> false;
                default -> true;
            };
        }
    }
}
