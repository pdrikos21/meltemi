package io.github.pdrikos21.meltemi.flights;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Date;
import java.util.List;

import org.bson.Document;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** What administrators do with the flights. */
@Service
class TimetableService {

    private final MongoTemplate mongo;
    private final FlightRepository flights;
    private final FlightSummaries summaries;
    private final Clock clock;
    private final WorldClock world;
    private final SharedTimetable timetable;

    TimetableService(MongoTemplate mongo, FlightRepository flights, FlightSummaries summaries, Clock clock,
            WorldClock world, SharedTimetable timetable) {
        this.mongo = mongo;
        this.flights = flights;
        this.summaries = summaries;
        this.clock = clock;
        this.world = world;
        this.timetable = timetable;
    }

    /** Flights that have not departed, the next one first. */
    List<FlightSummary> upcoming() {
        return summaries.find(Criteria.where("archivedAt").is(null).and("departureAt").gt(world.now()));
    }

    FlightSummary create(NewFlightRequest request) {
        if (request.origin() == request.destination()) {
            throw invalid("destination");
        }
        LocalDateTime departure = request.departure();
        if (!request.origin().hasLocalTime(departure)
                || !departure.atZone(request.origin().zone()).toInstant().isAfter(world.now())) {
            throw invalid("departure");
        }
        Flight flight = Flight.schedule(request.origin(), request.destination(), departure,
                request.durationMinutes(), request.priceCents());
        try {
            flights.insert(flight);
        } catch (DuplicateKeyException e) {
            throw new ApiException(HttpStatus.CONFLICT, "FLIGHT_CODE_TAKEN", "departure");
        }
        timetable.changed(flight.code());
        return summary(flight.code());
    }

    FlightSummary changePrice(String code, long priceCents) {
        updateWhileEmpty(code, new Document("priceCents", priceCents));
        return summary(code);
    }

    /** Hides the flight but keeps it, because old bookings still point to it. */
    void archive(String code) {
        updateWhileEmpty(code, new Document("archivedAt", Date.from(clock.instant())));
    }

    /**
     * Changes a flight only while all of its seats are free.
     *
     * <p>The check and the change are one operation of MongoDB, so a passenger cannot take a seat between them.
     */
    private void updateWhileEmpty(String code, Document values) {
        Document noSeatTaken = new Document("$not",
                new Document("$elemMatch", SeatConditions.taken(clock.instant())));
        Document empty = new Document("code", code).append("archivedAt", null).append("seats", noSeatTaken);
        long matched = mongo.execute(Flight.class, collection ->
                collection.updateOne(empty, new Document("$set", values)).getMatchedCount());
        if (matched == 1) {
            timetable.changed(code);
            return;
        }
        boolean exists = mongo.exists(
                Query.query(Criteria.where("code").is(code).and("archivedAt").is(null)), Flight.class);
        throw exists
                ? new ApiException(HttpStatus.CONFLICT, "SEATS_TAKEN")
                : new ApiException(HttpStatus.NOT_FOUND, "FLIGHT_NOT_FOUND");
    }

    private FlightSummary summary(String code) {
        return summaries.find(Criteria.where("code").is(code)).getFirst();
    }

    private static ApiException invalid(String field) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", field);
    }
}
