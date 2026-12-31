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
     * <p>From Athens this looks at hundreds of flights, so it does not count their seats. The first free one is enough.
     */
    List<Offer> bestOffers(Airport from, Instant after, Instant before) {
        // The departures are in the time of the airline, but a hold ends in real time
        Instant now = clock.instant();
        Document upcoming = new Document("origin", from.name()).append("archivedAt", null)
                .append("departureAt", new Document("$gt", Date.from(after)).append("$lt", Date.from(before)))
                .append("seats", new Document("$elemMatch", SeatConditions.free(now)));
        // Among equal prices the earliest flight wins
        Document cheapestFirst = new Document("lowestPriceCents", 1).append("departureAt", 1);
        Aggregation pipeline = Aggregation.newAggregation(
                Aggregation.stage(new Document("$match", upcoming)),
                Aggregation.stage(new Document("$project", new Document("_id", 0).append("destination", 1)
                        .append("departureAt", 1).append("durationMinutes", 1)
                        .append("lowestPriceCents", lowestPrice(Date.from(now))))),
                Aggregation.stage(new Document("$sort", cheapestFirst)),
                Aggregation.stage(new Document("$group", new Document("_id", "$destination")
                        .append("offer", new Document("$first", "$$ROOT")))),
                Aggregation.stage(new Document("$replaceRoot", new Document("newRoot", "$offer"))),
                Aggregation.stage(new Document("$sort", cheapestFirst)));
        return mongo.aggregate(pipeline, Flight.class, Offer.class).getMappedResults();
    }

    /** A flight that can still be bought, without its seats. */
    record Offer(Airport destination, long lowestPriceCents, Instant departureAt, int durationMinutes) {
    }

    /** Replaces the list of seats with three numbers. A hold that has ended counts as an available seat. */
    private static Document countSeats(Date now) {
        Document held = new Document("$eq", List.of("$$this.state", "HELD"));
        Document booked = new Document("$eq", List.of("$$this.state", "BOOKED"));
        Document active = new Document("$gt", List.of("$$this.expiresAt", now));
        return new Document("$project", new Document("code", 1).append("origin", 1).append("destination", 1)
                .append("departureAt", 1).append("durationMinutes", 1).append("priceCents", 1)
                .append("lowestPriceCents", lowestPrice(now))
                .append("availableSeats", count(free(now)))
                .append("heldSeats", count(and(held, active)))
                .append("bookedSeats", count(booked))
                .append("bookedLegroom", count(and(booked, hasLegroom()))));
    }

    /** The usual price, or more when only seats with more legroom are left. */
    private static Document lowestPrice(Date now) {
        // The limit ends the look at the first usual seat that is free, which is nearly always one of the first
        Document usual = new Document("$filter", new Document("input", "$seats")
                .append("cond", and(free(now), new Document("$not", List.of(hasLegroom())))).append("limit", 1));
        Document extra = byAircraft(Aircraft.SINGLE_AISLE.legroomCents(), Aircraft.TWIN_AISLE.legroomCents());
        return new Document("$cond", List.of(new Document("$eq", List.of(new Document("$size", usual), 1)),
                "$priceCents", new Document("$add", List.of("$priceCents", extra))));
    }

    private static Document free(Date now) {
        Document available = new Document("$eq", List.of("$$this.state", "AVAILABLE"));
        Document held = new Document("$eq", List.of("$$this.state", "HELD"));
        Document ended = new Document("$lte", List.of("$$this.expiresAt", now));
        return new Document("$or", List.of(available, and(held, ended)));
    }

    private static Document hasLegroom() {
        return new Document("$in", List.of("$$this.number",
                byAircraft(Aircraft.SINGLE_AISLE.legroomSeats(), Aircraft.TWIN_AISLE.legroomSeats())));
    }

    /** The same choice as Aircraft.forFlightOf. */
    private static Document byAircraft(Object single, Object twin) {
        return new Document("$cond", List.of(
                new Document("$lte", List.of("$durationMinutes", Aircraft.LONG_FLIGHT_MINUTES)), single, twin));
    }

    private static Document count(Document condition) {
        return new Document("$size", new Document("$filter",
                new Document("input", "$seats").append("cond", condition)));
    }

    private static Document and(Document first, Document second) {
        return new Document("$and", List.of(first, second));
    }
}
