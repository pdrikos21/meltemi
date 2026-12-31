package io.github.pdrikos21.meltemi.accounts;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.web.ApiException;

/**
 * Slows down the guessing of passwords and codes, in every quarter of an hour.
 *
 * <p>Ten attempts for one account from one address stop somebody who tries many passwords. The second limit stops
 * somebody who tries one common password on many accounts.
 *
 * <p>Behind Nginx the address is the one that Nginx saw, see nginx.conf and server.tomcat.remoteip in the settings.
 */
@Component
public class AttemptLimiter implements ApplicationRunner {

    static final int MAX_ATTEMPTS = 10;
    /** For all accounts together. High enough for an office where everybody shares one address */
    static final int MAX_FROM_ONE_ADDRESS = 150;

    private static final Duration WINDOW = Duration.ofMinutes(15);

    private final MongoTemplate mongo;
    private final Clock clock;

    AttemptLimiter(MongoTemplate mongo, Clock clock) {
        this.mongo = mongo;
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments args) {
        // Zero seconds after expiresAt: the time inside the document decides
        mongo.indexOps(Attempts.class)
                .createIndex(new Index().on("expiresAt", Sort.Direction.ASC).expire(0).named("expiry"));
    }

    /** What an attempt was counted as, so a success can take it back. */
    record Attempt(String forAccount, String fromAddress) {
    }

    /** Counts one attempt before anything is checked, so simultaneous guesses cannot slip through. */
    Attempt count(String action, String target, HttpServletRequest request) {
        long window = window();
        Instant end = endOf(window);
        String suffix = "|" + request.getRemoteAddr() + "|" + window;
        Attempt attempt = new Attempt(action + "|" + target.trim().toLowerCase(Locale.ROOT) + suffix,
                action + "|" + suffix);
        if (add(attempt.forAccount(), end) > MAX_ATTEMPTS || add(attempt.fromAddress(), end) > MAX_FROM_ONE_ADDRESS) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS");
        }
        return attempt;
    }

    /** Forgets the wrong attempts for this account. The ones for other accounts from the same address stay. */
    void succeeded(Attempt attempt) {
        mongo.remove(byKey(attempt.forAccount()), Attempts.class);
        mongo.updateFirst(byKey(attempt.fromAddress()), new Update().inc("count", -1), Attempts.class);
    }

    /**
     * For what everybody may do without a password, but not without end: creating accounts, starting simulations.
     *
     * @param limit how often one address may do it in a quarter of an hour
     */
    public void countFromAddress(String action, int limit, HttpServletRequest request) {
        long window = window();
        if (add(action + "||" + request.getRemoteAddr() + "|" + window, endOf(window)) > limit) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS");
        }
    }

    private long window() {
        return clock.instant().getEpochSecond() / WINDOW.toSeconds();
    }

    private static Instant endOf(long window) {
        return Instant.ofEpochSecond((window + 1) * WINDOW.toSeconds());
    }

    private int add(String key, Instant end) {
        Update oneMore = new Update().inc("count", 1).setOnInsert("expiresAt", end);
        Attempts attempts = mongo.findAndModify(byKey(key), oneMore,
                FindAndModifyOptions.options().upsert(true).returnNew(true), Attempts.class);
        return attempts == null ? 1 : attempts.count();
    }

    private static Query byKey(String key) {
        return Query.query(Criteria.where("id").is(key));
    }
}
