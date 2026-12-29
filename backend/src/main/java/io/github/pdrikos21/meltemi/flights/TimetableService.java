package io.github.pdrikos21.meltemi.flights;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

import org.bson.Document;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.web.ApiException;

/** What administrators do with the flights. */
@Service
class TimetableService {

    /** Replaces the list of seats with three numbers. */
    private static final String COUNT_SEATS = """
            { "$project": {
                "code": 1, "origin": 1, "destination": 1, "departureAt": 1, "durationMinutes": 1, "priceCents": 1,
                "availableSeats": { "$size": { "$filter": {
                    "input": "$seats", "cond": { "$eq": ["$$this.state", "AVAILABLE"] } } } },
                "heldSeats": { "$size": { "$filter": {
                    "input": "$seats", "cond": { "$eq": ["$$this.state", "HELD"] } } } },
                "bookedSeats": { "$size": { "$filter": {
                    "input": "$seats", "cond": { "$eq": ["$$this.state", "BOOKED"] } } } }
            } }""";

    private final MongoTemplate mongo;
    private final FlightRepository flights;
    private final Clock clock;

    TimetableService(MongoTemplate mongo, FlightRepository flights, Clock clock) {
        this.mongo = mongo;
        this.flights = flights;
        this.clock = clock;
    }

    /** Flights that have not departed, the next one first. */
    List<FlightSummary> upcoming() {
        return summaries(Criteria.where("archivedAt").is(null).and("departureAt").gt(clock.instant()));
    }

    FlightSummary create(NewFlightRequest request) {
        if (request.origin() == request.destination()) {
            throw invalid("destination");
        }
        LocalDateTime departure = request.departure();
        if (!request.origin().hasLocalTime(departure)
                || !departure.atZone(request.origin().zone()).toInstant().isAfter(clock.instant())) {
            throw invalid("departure");
        }
        Flight flight = Flight.schedule(request.origin(), request.destination(), departure,
                request.durationMinutes(), request.priceCents());
        try {
            flights.insert(flight);
        } catch (DuplicateKeyException e) {
            throw new ApiException(HttpStatus.CONFLICT, "FLIGHT_CODE_TAKEN", "departure");
        }
        return summary(flight.code());
    }

    FlightSummary changePrice(String code, long priceCents) {
        updateWhileEmpty(code, new Update().set("priceCents", priceCents));
        return summary(code);
    }

    /** Hides the flight but keeps it, because old bookings still point to it. */
    void archive(String code) {
        updateWhileEmpty(code, new Update().set("archivedAt", clock.instant()));
    }

    /**
     * Changes a flight only while all of its seats are free.
     *
     * <p>The check and the change are one operation of MongoDB, so a passenger cannot take a seat between them.
     */
    private void updateWhileEmpty(String code, Update update) {
        Query empty = Query.query(Criteria.where("code").is(code).and("archivedAt").is(null)
                .and("seats.state").nin(SeatState.HELD, SeatState.BOOKED));
        if (mongo.updateFirst(empty, update, Flight.class).getMatchedCount() == 1) {
            return;
        }
        boolean exists = mongo.exists(
                Query.query(Criteria.where("code").is(code).and("archivedAt").is(null)), Flight.class);
        throw exists
                ? new ApiException(HttpStatus.CONFLICT, "SEATS_TAKEN")
                : new ApiException(HttpStatus.NOT_FOUND, "FLIGHT_NOT_FOUND");
    }

    private FlightSummary summary(String code) {
        return summaries(Criteria.where("code").is(code)).getFirst();
    }

    private List<FlightSummary> summaries(Criteria criteria) {
        Aggregation pipeline = Aggregation.newAggregation(
                Aggregation.match(criteria),
                Aggregation.sort(Sort.by("departureAt", "code")),
                Aggregation.stage(Document.parse(COUNT_SEATS)));
        return mongo.aggregate(pipeline, Flight.class, FlightSummary.class).getMappedResults();
    }

    private static ApiException invalid(String field) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", field);
    }
}
