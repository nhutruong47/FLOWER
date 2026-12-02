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
 * The text has at least {@link #value()} visible characters. Spaces, invisible format characters (such as the
 * zero-width space) and control characters do not count, because the services trim text before storing it and
 * {@code @Size(min = …)} counts them (BUG-018). A null value is valid; combine with {@code @NotBlank}.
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

        private static boolean isVisible(int codePoint) {
            if (Character.isWhitespace(codePoint) || Character.isSpaceChar(codePoint)) {
                return false;
            }
            int type = Character.getType(codePoint);
            return type != Character.FORMAT && type != Character.CONTROL;
        }
    }
}
