package io.github.pdrikos21.meltemi.web;

import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;

/** The header that marks a repeated request, so a lost answer never turns into a second hold or booking. */
public final class IdempotencyKey {

    public static final String HEADER = "Idempotency-Key";

    private static final Pattern FORMAT = Pattern.compile("[A-Za-z0-9_-]{8,100}");

    private IdempotencyKey() {
    }

    public static String check(String key) {
        if (!FORMAT.matcher(key).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_REQUIRED");
        }
        return key;
    }
}
