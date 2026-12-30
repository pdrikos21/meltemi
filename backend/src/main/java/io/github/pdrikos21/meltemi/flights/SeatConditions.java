package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;
import java.util.Date;
import java.util.List;

import org.bson.Document;

/**
 * When a seat is free, in the language of MongoDB.
 *
 * <p>Every write checks the time by itself, so nothing depends on how fast the cleanup job runs.
 */
public final class SeatConditions {

    private SeatConditions() {
    }

    /** Matches a seat that nobody has, or whose hold has ended. */
    public static Document free(Instant now) {
        return new Document("$or", List.of(
                new Document("state", SeatState.AVAILABLE.name()),
                new Document("state", SeatState.HELD.name()).append("expiresAt", new Document("$lte", Date.from(now)))));
    }

    /** Matches a seat that somebody bought or still holds. */
    public static Document taken(Instant now) {
        return new Document("$or", List.of(
                new Document("state", SeatState.BOOKED.name()),
                new Document("state", SeatState.HELD.name()).append("expiresAt", new Document("$gt", Date.from(now)))));
    }
}
