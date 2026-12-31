package io.github.pdrikos21.meltemi.monitoring;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.config.SimulatedSpace;

/**
 * Counts what happens to the seats, for the graphs in Grafana.
 *
 * <p>The numbers live in the memory of one instance and start again with it. They show how busy Meltemi is, and never
 * how many seats are sold: only the database knows that. The passengers of a simulation do not count.
 */
@Component
public class Measurements {

    private final Counter seatsHeld;
    private final Counter seatsTaken;
    private final Counter ticketsSold;
    private final Counter ticketsCancelled;
    private final Counter transactionsRepeated;

    Measurements(MeterRegistry registry) {
        // Created at once, so a graph starts with a zero and not with the first event
        seatsHeld = registry.counter("meltemi.holds", "result", "held");
        seatsTaken = registry.counter("meltemi.holds", "result", "taken");
        ticketsSold = registry.counter("meltemi.tickets", "result", "sold");
        ticketsCancelled = registry.counter("meltemi.tickets", "result", "cancelled");
        transactionsRepeated = registry.counter("meltemi.transactions.repeated");
    }

    public void seatHeld() {
        add(seatsHeld, 1);
    }

    /** Somebody else was faster. That is a normal day and not a mistake. */
    public void seatWasTaken() {
        add(seatsTaken, 1);
    }

    public void ticketsSold(int howMany) {
        add(ticketsSold, howMany);
    }

    public void ticketCancelled() {
        add(ticketsCancelled, 1);
    }

    /** MongoDB stopped one of two transactions on the same flight, and it starts again. */
    public void transactionRepeats() {
        add(transactionsRepeated, 1);
    }

    private static void add(Counter counter, int amount) {
        if (!SimulatedSpace.isEntered()) {
            counter.increment(amount);
        }
    }
}
