package io.github.pdrikos21.meltemi.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/** Turns the exceptions of every controller into the same kind of response. */
@RestControllerAdvice
class ApiErrorHandler {

    @ExceptionHandler
    ResponseEntity<ApiError> onApiException(ApiException e) {
        return ResponseEntity.status(e.status()).body(e.error());
    }

    /** Names the wrong fields, but never repeats their values, because one of them may be a password. */
    @ExceptionHandler
    ResponseEntity<ApiError> onInvalidInput(MethodArgumentNotValidException e) {
        List<String> fields = e.getBindingResult().getFieldErrors().stream()
                .map(FieldError::getField).distinct().sorted().toList();
        return ResponseEntity.badRequest().body(new ApiError("VALIDATION_FAILED", fields));
    }

    /** The body is not JSON, or a value has the wrong type, for example an airport that does not exist. */
    @ExceptionHandler
    ResponseEntity<ApiError> onUnreadableBody(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest().body(new ApiError("VALIDATION_FAILED", List.of()));
    }

    @ExceptionHandler
    ResponseEntity<ApiError> onMissingParameter(MissingServletRequestParameterException e) {
        return wrongParameter(e.getParameterName());
    }

    @ExceptionHandler
    ResponseEntity<ApiError> onWrongParameter(MethodArgumentTypeMismatchException e) {
        return wrongParameter(e.getName());
    }

    private static ResponseEntity<ApiError> wrongParameter(String name) {
        return ResponseEntity.badRequest().body(new ApiError("VALIDATION_FAILED", List.of(name)));
    }

    @ExceptionHandler
    ResponseEntity<ApiError> onFailedSignIn(AuthenticationException e) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new ApiError("INVALID_CREDENTIALS", List.of()));
    }
}
