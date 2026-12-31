package io.github.pdrikos21.meltemi.inventory;

import java.time.Instant;
import java.util.Date;
import java.util.List;

import com.mongodb.client.model.UpdateOptions;

import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.config.FlightTurns;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.SeatConditions;
import io.github.pdrikos21.meltemi.flights.SeatState;

/**
 * The only place that changes the state of a seat.
 *
 * <p>Each method is one atomic update of the flight. The filter says what must be true, so if anything changed
 * in the meantime, nothing is written.
 */
@Component
class SeatStore {

    private final MongoTemplate mongo;
    private final FlightTurns turns;

    SeatStore(MongoTemplate mongo, FlightTurns turns) {
        this.mongo = mongo;
        this.turns = turns;
    }

    /**
     * Takes a free seat of a flight that is still on sale.
     *
     * @param leavesAfter only flights that leave after this moment are on sale
     * @param maxHolds how many seats one person may hold on one flight at the same time
     * @return false when the seat is not free, the flight is gone or the person holds too many seats
     */
    boolean hold(HoldRequest request, Instant now, Instant leavesAfter, int maxHolds) {
        Document activeHolds = new Document("$size", new Document("$filter", new Document("input", "$seats")
                .append("cond", new Document("$and", List.of(
                        new Document("$eq", List.of("$$this.state", "HELD")),
                        new Document("$eq", List.of("$$this.holderId", request.userId())),
                        new Document("$gt", List.of("$$this.expiresAt", Date.from(now))))))));
        Document filter = new Document("code", request.flightCode())
                .append("archivedAt", null)
                .append("departureAt", new Document("$gt", Date.from(leavesAfter)))
                .append("seats", new Document("$elemMatch",
                        new Document("number", request.seat()).append("$or", SeatConditions.free(now).get("$or"))))
                .append("$expr", new Document("$lt", List.of(activeHolds, maxHolds)));
        Document update = new Document("$set", new Document("seats.$[seat].state", "HELD")
                .append("seats.$[seat].holdId", request.holdId())
                .append("seats.$[seat].holderId", request.userId())
                .append("seats.$[seat].expiresAt", Date.from(request.expiresAt())));
        return update(request.flightCode(), filter, update, request.seat());
    }

    /** Sells a seat to the person who holds it. The hold id stays, so a cancellation can find the same seat. */
    boolean book(HeldSeat held, Instant now, Instant leavesAfter) {
        Document filter = new Document("code", held.flight().code())
                .append("departureAt", new Document("$gt", Date.from(leavesAfter)))
                .append("seats", new Document("$elemMatch", new Document("number", held.seat())
                        .append("holdId", held.holdId())
                        .append("holderId", held.userId())
                        .append("state", "HELD")
                        .append("expiresAt", new Document("$gt", Date.from(now)))));
        Document update = new Document("$set", new Document("seats.$[seat].state", "BOOKED"))
                .append("$unset", new Document("seats.$[seat].expiresAt", ""));
        return update(held.flight().code(), filter, update, held.seat());
    }

    /** Frees a seat only while the same hold still keeps it, so a late request cannot hurt the next passenger. */
    void release(HoldRequest request) {
        free(request.flightCode(), request.seat(), request.holdId(), SeatState.HELD);
    }

    /** @return false when the seat has another state or belongs to another hold */
    boolean free(String flightCode, String seat, String holdId, SeatState state) {
        Document filter = new Document("code", flightCode).append("seats", new Document("$elemMatch",
                new Document("number", seat).append("holdId", holdId).append("state", state.name())));
        Document update = new Document("$set", new Document("seats.$[seat].state", "AVAILABLE"))
                .append("$unset", new Document("seats.$[seat].holdId", "")
                        .append("seats.$[seat].holderId", "")
                        .append("seats.$[seat].expiresAt", ""));
        return update(flightCode, filter, update, seat);
    }

    /** Writes the ended holds as available seats. The check and the change of all seats are one step per flight. */
    void freeEndedHolds(Instant now) {
        Document filter = new Document("seats", new Document("$elemMatch",
                new Document("state", "HELD").append("expiresAt", new Document("$lte", Date.from(now)))));
        Document ended = new Document("$and", List.of(
                new Document("$eq", List.of("$$this.state", "HELD")),
                new Document("$lte", List.of("$$this.expiresAt", Date.from(now)))));
        Document available = new Document("number", "$$this.number").append("state", "AVAILABLE");
        Document seats = new Document("$map", new Document("input", "$seats")
                .append("in", new Document("$cond", List.of(ended, available, "$$this"))));
        List<Document> update = List.of(new Document("$set", new Document("seats", seats)));
        mongo.execute(Flight.class, collection -> collection.updateMany(filter, update));
    }

    private boolean update(String flightCode, Document filter, Document update, String seat) {
        UpdateOptions options = new UpdateOptions().arrayFilters(List.of(new Document("seat.number", seat)));
        long matched = turns.inTurn(List.of(flightCode), () -> mongo.execute(Flight.class, collection ->
                collection.updateOne(filter, update, options).getMatchedCount()));
        return matched == 1;
    }
}
