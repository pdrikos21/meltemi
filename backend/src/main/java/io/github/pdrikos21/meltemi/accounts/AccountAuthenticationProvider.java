package io.github.pdrikos21.meltemi.accounts;

import java.util.Locale;

import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Checks an email or username and a password against the users collection. */
@Component
class AccountAuthenticationProvider implements AuthenticationProvider {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final String unknownUserHash;

    AccountAuthenticationProvider(UserRepository users, PasswordEncoder passwordEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.unknownUserHash = passwordEncoder.encode("nobody has this password");
    }

    @Override
    public Authentication authenticate(Authentication attempt) {
        String login = attempt.getName().trim().toLowerCase(Locale.ROOT);
        String password = String.valueOf(attempt.getCredentials());
        UserAccount account = users.findByEmailOrUsername(login, login).orElse(null);

        // Always compare a hash: a faster answer would reveal that the account does not exist
        String hash = account == null ? unknownUserHash : account.passwordHash();
        boolean passwordMatches = passwordEncoder.matches(password, hash);
        if (account == null || !passwordMatches || account.status() != AccountStatus.ACTIVE) {
            throw new BadCredentialsException("Invalid credentials");
        }
        SignedInUser user = SignedInUser.of(account);
        return UsernamePasswordAuthenticationToken.authenticated(user, null, user.authorities());
    }

    @Override
    public boolean supports(Class<?> authentication) {
        return UsernamePasswordAuthenticationToken.class.isAssignableFrom(authentication);
    }
}
