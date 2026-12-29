package io.github.pdrikos21.meltemi.accounts;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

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

    AuthController(AccountService accounts, AccountAuthenticationProvider authenticator, SessionService sessions,
            AttemptLimiter limiter) {
        this.accounts = accounts;
        this.authenticator = authenticator;
        this.sessions = sessions;
        this.limiter = limiter;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    AccountView register(@Valid @RequestBody RegisterRequest body) {
        return AccountView.of(accounts.register(body));
    }

    @PostMapping("/login")
    AccountView login(@Valid @RequestBody LoginRequest body, HttpServletRequest request,
            HttpServletResponse response) {
        String attempts = limiter.count("login", body.login(), request);
        Authentication authentication = authenticator.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(body.login(), body.password()));
        limiter.clear(attempts);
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
        UserAccount account = accounts.changePassword(user.id(), body.currentPassword(), body.newPassword());
        sessions.keepOnlyThisOne(account, request, response);
        return AccountView.of(account);
    }
}
