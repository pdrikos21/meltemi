package io.github.pdrikos21.meltemi.accounts;

import java.security.SecureRandom;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.web.ApiException;

/** Closes an account without losing its history, and opens it again with a code that works once. */
@Service
class DeactivationService {

    private static final int CODE_LENGTH = 12;
    // No i, l, o, 0 and 1, because people confuse them when they write the code down
    private static final String CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

    private final MongoTemplate mongo;
    private final UserRepository users;
    private final AccountService accounts;
    private final PasswordEncoder passwordEncoder;
    private final SecureRandom random = new SecureRandom();
    private final String unknownCodeHash;

    DeactivationService(MongoTemplate mongo, UserRepository users, AccountService accounts,
            PasswordEncoder passwordEncoder) {
        this.mongo = mongo;
        this.users = users;
        this.accounts = accounts;
        this.passwordEncoder = passwordEncoder;
        this.unknownCodeHash = passwordEncoder.encode("nobody has this code");
    }

    /** @return the code. Only its hash is stored, so nobody can read it again later. */
    String deactivate(String accountId, String password) {
        UserAccount account = accounts.activeAccount(accountId);
        if (!passwordEncoder.matches(password, account.passwordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WRONG_PASSWORD", "password");
        }
        String code = newCode();
        Query stillActive = Query.query(Criteria.where("id").is(accountId).and("status").is(AccountStatus.ACTIVE));
        Update close = new Update()
                .set("status", AccountStatus.DEACTIVATED)
                .set("reactivationHash", passwordEncoder.encode(code));
        // Of two simultaneous requests only one may return a code, otherwise one of the codes would not work
        if (mongo.updateFirst(stillActive, close, UserAccount.class).getModifiedCount() != 1) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "NOT_SIGNED_IN");
        }
        return code;
    }

    /** Gives the same answer for a wrong passport, a wrong code and a used code. */
    void reactivate(String passport, String code) {
        UserAccount account = users.findByPassport(passport)
                .filter(found -> found.reactivationHash() != null).orElse(null);
        String hash = account == null ? unknownCodeHash : account.reactivationHash();
        boolean codeMatches = passwordEncoder.matches(code, hash);
        if (account == null || !codeMatches || !open(account)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REACTIVATION_FAILED");
        }
    }

    /** The hash is part of the condition and disappears with the update, so a code works only once. */
    private boolean open(UserAccount account) {
        Query unused = Query.query(
                Criteria.where("id").is(account.id()).and("reactivationHash").is(account.reactivationHash()));
        Update open = new Update().set("status", AccountStatus.ACTIVE).unset("reactivationHash");
        return mongo.updateFirst(unused, open, UserAccount.class).getModifiedCount() == 1;
    }

    private String newCode() {
        return random.ints(CODE_LENGTH, 0, CODE_ALPHABET.length())
                .map(CODE_ALPHABET::charAt)
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                .toString();
    }
}
