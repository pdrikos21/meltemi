package io.github.pdrikos21.meltemi.simulation;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import io.github.pdrikos21.meltemi.flights.Airport;

/**
 * The latest simulation, as the screen shows it.
 *
 * <p>It lives in the real database, so every instance can show a simulation that another one runs.
 *
 * @param id        always the same, because only one simulation runs at a time
 * @param aliveAt   the last sign of life. A simulation without one belongs to an instance that has stopped
 * @param elapsedMs since the travellers started
 * @param counts    by the name of a Count
 * @param checks    empty until the simulation ends
 */
@Document("simulation")
record SimulationRun(@Id String id, String runId, Scenario scenario, State state, Instant aliveAt, long elapsedMs,
        int travellers, List<Cabin> cabins, Map<String, Long> counts, List<Event> events, Speed speed,
        List<Check> checks) {

    static final String LATEST = "latest";

    enum State {
        PREPARING, RUNNING, DONE, FAILED
    }

    /** What the travellers met on their way. */
    enum Count {
        /** Tickets that somebody bought */
        TICKETS,
        /** Somebody else was faster, so the traveller chose another seat */
        SEAT_WAS_TAKEN,
        /** Travellers who heard that no seat is left */
        TOLD_SOLD_OUT,
        /** Requests without an answer, which the traveller sent again */
        ASKED_AGAIN,
        /** Confirmations that were sent twice on purpose */
        CONFIRMED_TWICE,
        /** Money that the bank kept aside although nobody heard about it. It never becomes a charge */
        UNHEARD_PAYMENTS,
        CANCELLED,
        /** The second press of the same cancellation */
        ALREADY_CANCELLED,
        REFUNDED_CENTS
    }

    enum Rule {
        NO_SEAT_TWICE, SEATS_MATCH_TICKETS, EVERYBODY_ANSWERED, NOBODY_PAID_TWICE, MONEY_MATCHES, SAME_ANSWER_TWICE
    }

    record Check(Rule rule, boolean ok) {
    }

    /** @param seats one letter for each seat: F free, H held, B booked */
    record Cabin(String flight, Airport destination, String seats) {
    }

    enum Happening {
        ONE_SEAT_LEFT, PRESSED_TOGETHER, GOT_THE_SEAT, SEAT_TAKEN, BOUGHT, SAME_TICKET, SOLD_OUT, CANCELLED,
        EVERYBODY_STARTS, PAYMENTS_DOWN, PAYMENTS_BACK, AIRPORT_CLOSES, EVERYBODY_ANSWERED
    }

    /**
     * @param who    a traveller, or null when it is about all of them
     * @param detail a seat or a booking code
     * @param tookMs how long the traveller waited for this answer
     */
    record Event(long atMs, Happening what, String who, String detail, Long tookMs) {
    }

    /** How long the travellers waited for a hold, a payment, a ticket or a cancellation, not for looking around. */
    record Speed(int answers, long perSecond, long halfMs, long most95Ms, long most99Ms, long longestMs) {
    }
}
