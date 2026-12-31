package io.github.pdrikos21.meltemi.flights;

import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import java.util.List;

import org.bson.Document;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.stereotype.Component;

/** Reads flights with counted seats, the next departure first. */
@Component
class FlightSummaries {

    private final MongoTemplate mongo;
    private final Clock clock;

    FlightSummaries(MongoTemplate mongo, Clock clock) {
        this.mongo = mongo;
        this.clock = clock;
    }

    List<FlightSummary> find(Criteria criteria) {
        Aggregation pipeline = Aggregation.newAggregation(
                Aggregation.match(criteria),
                Aggregation.sort(Sort.by("departureAt", "code")),
                Aggregation.stage(countSeats(Date.from(clock.instant()))));
        return mongo.aggregate(pipeline, Flight.class, FlightSummary.class).getMappedResults();
    }

    /**
     * The best offer for every city that has a free seat, the cheapest city first.
     *
     * <p>From Athens this looks at hundreds of flights, so it does not count their seats. One free seat is enough.
     */
    List<Offer> bestOffers(Airport from, Instant after, Instant before) {
        Document upcoming = new Document("origin", from.name()).append("archivedAt", null)
                .append("departureAt", new Document("$gt", Date.from(after)).append("$lt", Date.from(before)))
                .append("seats", new Document("$elemMatch", SeatConditions.free(after)));
        // Among equal prices the earliest flight wins
        Document cheapestFirst = new Document("priceCents", 1).append("departureAt", 1);
        Aggregation pipeline = Aggregation.newAggregation(
                Aggregation.stage(new Document("$match", upcoming)),
                Aggregation.stage(new Document("$project", new Document("_id", 0).append("destination", 1)
                        .append("priceCents", 1).append("departureAt", 1).append("durationMinutes", 1))),
                Aggregation.stage(new Document("$sort", cheapestFirst)),
                Aggregation.stage(new Document("$group", new Document("_id", "$destination")
                        .append("offer", new Document("$first", "$$ROOT")))),
                Aggregation.stage(new Document("$replaceRoot", new Document("newRoot", "$offer"))),
                Aggregation.stage(new Document("$sort", cheapestFirst)));
        return mongo.aggregate(pipeline, Flight.class, Offer.class).getMappedResults();
    }

    /** A flight that can still be bought, without its seats. */
    record Offer(Airport destination, long priceCents, Instant departureAt, int durationMinutes) {
    }

    /** Replaces the list of seats with three numbers. A hold that has ended counts as an available seat. */
    private static Document countSeats(Date now) {
        Document available = new Document("$eq", List.of("$$this.state", "AVAILABLE"));
        Document held = new Document("$eq", List.of("$$this.state", "HELD"));
        Document booked = new Document("$eq", List.of("$$this.state", "BOOKED"));
        Document ended = new Document("$lte", List.of("$$this.expiresAt", now));
        Document active = new Document("$gt", List.of("$$this.expiresAt", now));
        return new Document("$project", new Document("code", 1).append("origin", 1).append("destination", 1)
                .append("departureAt", 1).append("durationMinutes", 1).append("priceCents", 1)
                .append("availableSeats", count(or(available, and(held, ended))))
                .append("heldSeats", count(and(held, active)))
                .append("bookedSeats", count(booked)));
    }

    private static Document count(Document condition) {
        return new Document("$size", new Document("$filter",
                new Document("input", "$seats").append("cond", condition)));
    }

    private static Document and(Document first, Document second) {
        return new Document("$and", List.of(first, second));
    }

    private static Document or(Document first, Document second) {
        return new Document("$or", List.of(first, second));
    }
}
