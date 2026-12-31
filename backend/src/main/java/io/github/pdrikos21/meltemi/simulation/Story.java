package io.github.pdrikos21.meltemi.simulation;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.BiFunction;
import java.util.stream.IntStream;

import io.github.pdrikos21.meltemi.bookings.Booking;
import io.github.pdrikos21.meltemi.inventory.Hold;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Happening;

/** What happens in each scenario. It runs on one thread that waits for the travellers. */
class Story {

    private static final Duration LONGEST = Duration.ofMinutes(2);
    /** People who watch two travellers need the time to read */
    private static final Duration PAUSE = Duration.ofMillis(1_200);
    private static final Duration OUTAGE = Duration.ofSeconds(5);

    private final Scenario scenario;
    private final Experiment experiment;
    private final List<String> flights;

    Story(Scenario scenario, Experiment experiment, List<String> flights) {
        this.scenario = scenario;
        this.experiment = experiment;
        this.flights = flights;
    }

    void tell(String lastSeat) throws Exception {
        switch (scenario) {
            case ONE_SEAT -> twoTravellersAndOneSeat(lastSeat);
            case THOUSAND_BOOKINGS, SOLD_OUT -> everybodyAtOnce();
            case PAYMENT_OUTAGE -> theBankGoesAway();
            case AIRPORT_CLOSED -> theAirportCloses();
        }
    }

    private void everybodyAtOnce() throws Exception {
        experiment.startClock();
        experiment.tell(Happening.EVERYBODY_STARTS);
        waitFor(forEverybody(experiment::buy));
        experiment.tell(Happening.EVERYBODY_ANSWERED);
        experiment.stopClock();
    }

    private void twoTravellersAndOneSeat(String seat) throws Exception {
        String flight = flights.getFirst();
        experiment.startClock();
        experiment.tell(Happening.ONE_SEAT_LEFT, null, seat, null);
        rest();
        experiment.tell(Happening.PRESSED_TOGETHER, null, seat, null);
        long pressed = System.nanoTime();
        List<String> both = List.of("Maria", "Nikos");
        List<CompletableFuture<Hold>> presses = both.stream().map(who ->
                experiment.hold(who, flight, seat).thenApply(hold -> {
                    experiment.tell(hold != null ? Happening.GOT_THE_SEAT : Happening.SEAT_TAKEN, who, seat,
                            TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - pressed));
                    return hold;
                })).toList();
        waitFor(presses);
        int first = presses.getFirst().join() != null ? 0 : 1;
        String winner = both.get(first);
        String other = both.get(1 - first);
        rest();

        Booking ticket = waitFor(experiment.payAndConfirm(winner, presses.get(first).join().holdId()));
        experiment.tell(Happening.BOUGHT, winner, ticket.code(), null);
        experiment.tell(Happening.SAME_TICKET, winner, ticket.code(), null);
        rest();
        waitFor(experiment.buy(other, flight));
        experiment.tell(Happening.SOLD_OUT, other, null, null);
        rest();
        waitFor(experiment.cancel(ticket));
        experiment.tell(Happening.CANCELLED, winner, seat, null);
        rest();
        Booking second = waitFor(experiment.buy(other, flight));
        experiment.tell(Happening.BOUGHT, other, second.code(), null);
        experiment.stopClock();
    }

    private void theBankGoesAway() throws Exception {
        List<CompletableFuture<Hold>> holds = forEverybody(experiment::findSeat);
        waitFor(holds);
        experiment.startClock();
        experiment.setPaymentsDown(true);
        experiment.tell(Happening.PAYMENTS_DOWN);
        List<CompletableFuture<Booking>> tickets = IntStream.range(0, holds.size())
                .mapToObj(i -> experiment.payAndConfirm(name(i), holds.get(i).join().holdId())).toList();
        Thread.sleep(OUTAGE);
        experiment.setPaymentsDown(false);
        experiment.tell(Happening.PAYMENTS_BACK);
        waitFor(tickets);
        experiment.tell(Happening.EVERYBODY_ANSWERED);
        experiment.stopClock();
    }

    private void theAirportCloses() throws Exception {
        List<CompletableFuture<Booking>> tickets = forEverybody(experiment::buy);
        waitFor(tickets);
        rest();
        experiment.startClock();
        experiment.tell(Happening.AIRPORT_CLOSES);
        waitFor(tickets.stream().map(ticket -> experiment.cancelTwice(ticket.join())).toList());
        experiment.tell(Happening.EVERYBODY_ANSWERED);
        experiment.stopClock();
    }

    /** The travellers share the flights equally, and all of them start before anybody waits for an answer. */
    private <T> List<CompletableFuture<T>> forEverybody(BiFunction<String, String, CompletableFuture<T>> action) {
        return IntStream.range(0, scenario.travellers())
                .mapToObj(i -> action.apply(name(i), flights.get(i % flights.size()))).toList();
    }

    private static String name(int number) {
        return "traveller-" + (number + 1);
    }

    private static void rest() throws InterruptedException {
        Thread.sleep(PAUSE);
    }

    private static <T> T waitFor(CompletableFuture<T> one) throws Exception {
        return one.get(LONGEST.toMillis(), TimeUnit.MILLISECONDS);
    }

    private static <T> void waitFor(List<CompletableFuture<T>> all) throws Exception {
        waitFor(CompletableFuture.allOf(all.toArray(CompletableFuture[]::new)));
    }
}
