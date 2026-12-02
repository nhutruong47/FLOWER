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
 * The text takes at most {@link #value()} bytes in UTF-8. Used for new passwords: bcrypt reads only the first 72
 * bytes, so a longer password would be cut short without the user knowing (BUG-020). Vietnamese letters take 2 to
 * 3 bytes each. A null value is valid; combine with {@code @NotBlank}.
 */
@Documented
@Constraint(validatedBy = MaxUtf8Bytes.Validator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface MaxUtf8Bytes {

    int value();

    String message() default "must be at most {value} bytes in UTF-8";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};

    class Validator implements ConstraintValidator<MaxUtf8Bytes, CharSequence> {

        private int maximum;

        @Override
        public void initialize(MaxUtf8Bytes annotation) {
            this.maximum = annotation.value();
        }

        @Override
        public boolean isValid(CharSequence text, ConstraintValidatorContext context) {
            if (text == null) {
                return true;
            }
            long bytes = 0;
            for (int i = 0; i < text.length() && bytes <= maximum; ) {
                int codePoint = Character.codePointAt(text, i);
                bytes += utf8Length(codePoint);
                i += Character.charCount(codePoint);
            }
            return bytes <= maximum;
        }

        private static int utf8Length(int codePoint) {
            if (codePoint < 0x80) {
                return 1;
            }
            if (codePoint < 0x800) {
                return 2;
            }
            // A lone surrogate is written as "?" (1 byte) by Java's encoder; counting 3 is the safe side.
            return codePoint < 0x10000 ? 3 : 4;
        }
    }
}
