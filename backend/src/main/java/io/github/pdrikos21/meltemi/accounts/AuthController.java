package io.github.pdrikos21.meltemi.accounts;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Registration, sign-in and password change. Spring Security itself answers /logout. */
@RestController
@RequestMapping("/api/v1/auth")
class AuthController {

    private final AccountService accounts;
    private final AccountAuthenticationProvider authenticator;
    private final SessionService sessions;
    private final AttemptLimiter limiter;
    private final int registrationsPerAddress;

    AuthController(AccountService accounts, AccountAuthenticationProvider authenticator, SessionService sessions,
            AttemptLimiter limiter, @Value("${meltemi.limits.registrations}") int registrationsPerAddress) {
        this.accounts = accounts;
        this.authenticator = authenticator;
        this.sessions = sessions;
        this.limiter = limiter;
        this.registrationsPerAddress = registrationsPerAddress;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    AccountView register(@Valid @RequestBody RegisterRequest body, HttpServletRequest request) {
        // Every account may hold seats and ask which emails are taken, so nobody gets a thousand of them
        limiter.countFromAddress("register", registrationsPerAddress, request);
        return AccountView.of(accounts.register(body));
    }

    @PostMapping("/login")
    AccountView login(@Valid @RequestBody LoginRequest body, HttpServletRequest request,
            HttpServletResponse response) {
        AttemptLimiter.Attempt attempt = limiter.count("login", body.login(), request);
        Authentication authentication = authenticator.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(body.login(), body.password()));
        limiter.succeeded(attempt);
        sessions.start(authentication, request, response);
        return AccountView.of(accounts.activeAccount(authentication.getName()));
    }

    @GetMapping("/me")
    AccountView me(@AuthenticationPrincipal SignedInUser user) {
        return AccountView.of(accounts.activeAccount(user.id()));
    }

    @PostMapping("/change-password")
    AccountView changePassword(@AuthenticationPrincipal SignedInUser user,
            @Valid @RequestBody ChangePasswordRequest body, HttpServletRequest request,
            HttpServletResponse response) {
        // Whoever finds an open screen must not be able to try passwords on it
        AttemptLimiter.Attempt attempt = limiter.count("password", user.id(), request);
        UserAccount account = accounts.changePassword(user.id(), body.currentPassword(), body.newPassword());
        limiter.succeeded(attempt);
        sessions.keepOnlyThisOne(account, request, response);
        return AccountView.of(account);
    }
}
