package io.github.pdrikos21.meltemi.accounts;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Closing and reopening a passenger account. */
@RestController
@RequestMapping("/api/v1/accounts")
class AccountController {

    private final DeactivationService deactivation;
    private final SessionService sessions;
    private final AttemptLimiter limiter;

    AccountController(DeactivationService deactivation, SessionService sessions, AttemptLimiter limiter) {
        this.deactivation = deactivation;
        this.sessions = sessions;
        this.limiter = limiter;
    }

    @PostMapping("/me/deactivate")
    ReactivationCode deactivate(@AuthenticationPrincipal SignedInUser user, @Valid @RequestBody DeactivateRequest body,
            HttpServletRequest request) {
        // The same count as for a change of the password, because both ask for the current one
        AttemptLimiter.Attempt attempt = limiter.count("password", user.id(), request);
        String code = deactivation.deactivate(user.id(), body.password());
        limiter.succeeded(attempt);
        sessions.endAll(user.id(), request);
        return new ReactivationCode(code);
    }

    @PostMapping("/reactivate")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reactivate(@Valid @RequestBody ReactivateRequest body, HttpServletRequest request) {
        AttemptLimiter.Attempt attempt = limiter.count("reactivate", body.passport(), request);
        deactivation.reactivate(body.passport(), body.code());
        limiter.succeeded(attempt);
    }
}
