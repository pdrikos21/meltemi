package io.github.pdrikos21.meltemi.flights;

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

    FlightSummaries(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    List<FlightSummary> find(Criteria criteria) {
        Aggregation pipeline = Aggregation.newAggregation(
                Aggregation.match(criteria),
                Aggregation.sort(Sort.by("departureAt", "code")),
                Aggregation.stage(Document.parse(COUNT_SEATS)));
        return mongo.aggregate(pipeline, Flight.class, FlightSummary.class).getMappedResults();
    }
}
