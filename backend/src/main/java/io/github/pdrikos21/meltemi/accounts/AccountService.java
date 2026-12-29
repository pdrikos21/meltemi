package io.github.pdrikos21.meltemi.accounts;

import java.time.Clock;
import java.time.Instant;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.web.ApiException;

/** Rules for creating accounts and changing passwords. */
@Service
class AccountService {

    private final MongoTemplate mongo;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;

    AccountService(MongoTemplate mongo, UserRepository users, PasswordEncoder passwordEncoder, Clock clock) {
        this.mongo = mongo;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    UserAccount register(RegisterRequest request) {
        PasswordRules.check(request.password(), "password");
        UserAccount account = new UserAccount(null, request.email(), request.username(), request.fullName(),
                request.passport(), passwordEncoder.encode(request.password()), Role.PASSENGER, AccountStatus.ACTIVE,
                false, Instant.now(clock), null);
        try {
            // No check before the insert: two simultaneous requests would both pass it
            return users.insert(account);
        } catch (DuplicateKeyException e) {
            throw alreadyTaken(e);
        }
    }

    /** @return the temporary password. Only its hash is stored, so nobody can read it again later. */
    String createAdmin(NewAdminRequest request) {
        String password = SecretCode.random();
        try {
            users.insert(new UserAccount(null, request.email(), null, request.fullName(), null,
                    passwordEncoder.encode(password), Role.ADMIN, AccountStatus.ACTIVE, true, Instant.now(clock), null));
            return password;
        } catch (DuplicateKeyException e) {
            throw alreadyTaken(e);
        }
    }

    UserAccount activeAccount(String id) {
        return users.findById(id)
                .filter(account -> account.status() == AccountStatus.ACTIVE)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "NOT_SIGNED_IN"));
    }

    UserAccount changePassword(String id, String currentPassword, String newPassword) {
        UserAccount account = activeAccount(id);
        if (!passwordEncoder.matches(currentPassword, account.passwordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WRONG_PASSWORD", "currentPassword");
        }
        PasswordRules.check(newPassword, "newPassword");
        if (newPassword.equals(currentPassword)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SAME_PASSWORD", "newPassword");
        }
        // The old hash is part of the condition, so of two simultaneous changes only the first one wins
        Query unchanged = Query.query(Criteria.where("id").is(id).and("passwordHash").is(account.passwordHash()));
        Update update = new Update()
                .set("passwordHash", passwordEncoder.encode(newPassword))
                .set("mustChangePassword", false);
        if (mongo.updateFirst(unchanged, update, UserAccount.class).getModifiedCount() != 1) {
            throw new ApiException(HttpStatus.CONFLICT, "PASSWORD_ALREADY_CHANGED");
        }
        return activeAccount(id);
    }

    /** MongoDB names the violated index in the message; the names are set in AccountSetup. */
    private static ApiException alreadyTaken(DuplicateKeyException e) {
        String message = String.valueOf(e.getMessage());
        if (message.contains(AccountSetup.USERNAME_INDEX)) {
            return new ApiException(HttpStatus.CONFLICT, "USERNAME_TAKEN", "username");
        }
        if (message.contains(AccountSetup.PASSPORT_INDEX)) {
            return new ApiException(HttpStatus.CONFLICT, "PASSPORT_TAKEN", "passport");
        }
        return new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "email");
    }
}
