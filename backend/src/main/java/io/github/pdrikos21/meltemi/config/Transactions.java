package io.github.pdrikos21.meltemi.config;

import java.time.Duration;
import java.util.Collection;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Consumer;
import java.util.function.Supplier;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoExceptionTranslator;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import io.github.pdrikos21.meltemi.monitoring.Measurements;
import io.github.pdrikos21.meltemi.web.ApiException;

/**
 * Runs work that must be written completely or not at all.
 *
 * <p>When two transactions touch the same flight, MongoDB stops one of them. That is normal, so we wait a little
 * and try again. FlightTurns keeps it rare, because only another instance can still be in the way.
 */
@Component
public class Transactions {

    private static final Duration PATIENCE = Duration.ofSeconds(20);
    private static final int LONGEST_PAUSE_MILLIS = 200;

    private final TransactionTemplate transaction;
    private final FlightTurns turns;
    private final Measurements measurements;
    private final MongoExceptionTranslator failures = new MongoExceptionTranslator();

    Transactions(PlatformTransactionManager manager, FlightTurns turns, Measurements measurements) {
        this.transaction = new TransactionTemplate(manager);
        this.turns = turns;
        this.measurements = measurements;
    }

    /**
     * @param flights the codes of the flights that the work changes
     * @param earlier finds the result when a previous attempt was saved but its answer got lost
     * @param work    everything that belongs together. It may run many times, so it must only write to MongoDB
     * @param saved   hears about the result once, after MongoDB has saved it, and not when the result is an earlier one
     */
    public <T> T run(Collection<String> flights, Supplier<Optional<T>> earlier, Supplier<T> work,
            Consumer<T> saved) {
        long start = System.nanoTime();
        for (int attempt = 0;; attempt++) {
            Optional<T> result = earlier.get();
            if (result.isPresent()) {
                return result.get();
            }
            T done = null;
            try {
                // Nobody waits for the pause between two attempts
                done = turns.inTurn(flights, () -> transaction.execute(status -> work.get()));
            } catch (RuntimeException e) {
                if (!canTryAgain(e)) {
                    throw e;
                }
            }
            if (done != null) {
                saved.accept(done);
                return done;
            }
            measurements.transactionRepeats();
            if (System.nanoTime() - start > PATIENCE.toNanos()) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "BUSY");
            }
            pause(attempt);
        }
    }

    /** A duplicate key means that a simultaneous request was faster, so the next attempt finds its result. */
    private boolean canTryAgain(RuntimeException e) {
        return e instanceof DuplicateKeyException || failures.isTransientFailure(e);
    }

    /** Longer after every attempt and always random, otherwise the same requests would collide again. */
    private static void pause(int attempt) {
        int longest = Math.min(LONGEST_PAUSE_MILLIS, 10 << Math.min(attempt, 5));
        try {
            Thread.sleep(ThreadLocalRandom.current().nextInt(1, longest + 1));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while waiting for a transaction", e);
        }
    }
}
