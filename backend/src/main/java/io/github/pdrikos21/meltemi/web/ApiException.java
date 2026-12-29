package io.github.pdrikos21.meltemi.web;

import java.util.List;

import org.springframework.http.HttpStatus;

/** Stops a request with a status and a code that the client understands. */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final ApiError error;

    public ApiException(HttpStatus status, String code, String... fields) {
        super(code);
        this.status = status;
        this.error = new ApiError(code, List.of(fields));
    }

    HttpStatus status() {
        return status;
    }

    ApiError error() {
        return error;
    }
}
