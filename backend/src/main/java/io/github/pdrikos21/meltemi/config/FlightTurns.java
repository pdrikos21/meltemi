package io.github.pdrikos21.meltemi.config;

import java.time.Duration;
import java.util.Collection;
import java.util.List;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;
import java.util.stream.Stream;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.web.ApiException;

/**
 * Lets the requests of this instance change a flight one after the other.
 *
 * <p>The seats are safe without it, because MongoDB decides who gets one. This is about the crowd in front of MongoDB.
 * It lets only so many writes work at the same time, and a small server gets few of these places. When a transaction
 * has changed a flight, every other write of that flight keeps its place while it waits. With enough of them, no place
 * is left for the transaction itself, and everything stands still. Here they wait before they take a place.
 *
 * <p>Another instance has turns of its own. So at most one write of each instance meets the others in MongoDB.
 */
@Component
public class FlightTurns {

    /** Two flights can share a line. Then they only wait a little longer */
    private static final int LINES = 256;
    private static final Duration PATIENCE = Duration.ofSeconds(20);

    private final List<ReentrantLock> lines = Stream.generate(() -> new ReentrantLock(true)).limit(LINES).toList();

    /**
     * Waits for the turn of all these flights and then does the change. A change inside of a change goes on at once.
     *
     * @param flights the codes of the flights that the change writes to
     */
    public <T> T inTurn(Collection<String> flights, Supplier<T> change) {
        // Everybody takes the lines in the same order, so two trips with the same flights cannot wait for each other
        List<ReentrantLock> needed = flights.stream().map(code -> Math.floorMod(code.hashCode(), LINES)).distinct()
                .sorted().map(lines::get).toList();
        int taken = 0;
        try {
            for (ReentrantLock line : needed) {
                if (!line.tryLock(PATIENCE.toMillis(), TimeUnit.MILLISECONDS)) {
                    throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "BUSY");
                }
                taken++;
            }
            return change.get();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while waiting for a flight", e);
        } finally {
            needed.subList(0, taken).forEach(ReentrantLock::unlock);
        }
    }
}
