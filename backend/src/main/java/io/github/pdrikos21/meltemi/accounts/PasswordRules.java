package io.github.pdrikos21.meltemi.accounts;

import java.nio.charset.StandardCharsets;

import org.springframework.http.HttpStatus;

import io.github.pdrikos21.meltemi.web.ApiException;

/** At least eight characters with a digit, and short enough for bcrypt. */
final class PasswordRules {

    private static final int MIN_CHARACTERS = 8;
    // bcrypt ignores everything after 72 bytes; Greek letters take two bytes each
    private static final int MAX_BYTES = 72;

    private PasswordRules() {
    }

    /** @param field name of the input field, so the form can show the error in the right place */
    static void check(String password, String field) {
        boolean valid = password.length() >= MIN_CHARACTERS
                && password.getBytes(StandardCharsets.UTF_8).length <= MAX_BYTES
                && password.chars().anyMatch(c -> c >= '0' && c <= '9');
        if (!valid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", field);
        }
    }
}
