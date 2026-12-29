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

/** Slows down the guessing of passwords and codes: ten attempts for one account in every quarter of an hour. */
@Component
class AttemptLimiter implements ApplicationRunner {

    static final int MAX_ATTEMPTS = 10;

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

    /**
     * Counts one attempt before anything is checked, so simultaneous guesses cannot slip through.
     *
     * @return the key to clear after a success
     */
    String count(String action, String target, HttpServletRequest request) {
        long window = clock.instant().getEpochSecond() / WINDOW.toSeconds();
        String key = String.join("|", action, target.trim().toLowerCase(Locale.ROOT), request.getRemoteAddr(),
                Long.toString(window));
        Update oneMore = new Update().inc("count", 1)
                .setOnInsert("expiresAt", Instant.ofEpochSecond((window + 1) * WINDOW.toSeconds()));
        Attempts attempts = mongo.findAndModify(byKey(key), oneMore,
                FindAndModifyOptions.options().upsert(true).returnNew(true), Attempts.class);
        if (attempts != null && attempts.count() > MAX_ATTEMPTS) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS");
        }
        return key;
    }

    void clear(String key) {
        mongo.remove(byKey(key), Attempts.class);
    }

    private static Query byKey(String key) {
        return Query.query(Criteria.where("id").is(key));
    }
}
