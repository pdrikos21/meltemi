package io.github.pdrikos21.meltemi.simulation;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.LongAdder;

import io.github.pdrikos21.meltemi.bookings.Booking;
import io.github.pdrikos21.meltemi.bookings.BookingRequest;
import io.github.pdrikos21.meltemi.bookings.BookingService;
import io.github.pdrikos21.meltemi.bookings.Passenger;
import io.github.pdrikos21.meltemi.config.SimulatedSpace;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.flights.Seat;
import io.github.pdrikos21.meltemi.inventory.Hold;
import io.github.pdrikos21.meltemi.inventory.HoldService;
import io.github.pdrikos21.meltemi.payments.Payment;
import io.github.pdrikos21.meltemi.payments.PaymentRequest;
import io.github.pdrikos21.meltemi.payments.PaymentService;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Count;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Event;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Happening;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Speed;
import io.github.pdrikos21.meltemi.web.ApiException;

/**
 * The travellers of one simulation: what they do, how long they wait and what they hear.
 *
 * <p>They use the same services as the web app. Like the web app, they ask again with the same key when an answer
 * gets lost.
 */
class Experiment implements AutoCloseable {

    /** The parts of Meltemi that a traveller can reach. */
    record Meltemi(HoldService holds, PaymentService payments, BookingService bookings, FlightRepository flights,
            Clock clock) {
    }

    /** Fewer than the connections to MongoDB, so real passengers always find a free one. */
    private static final int WORKERS = 48;
    private static final int MOST_ATTEMPTS = 60;
    private static final String CARD = "4242424242424242";

    private final Meltemi meltemi;
    private final int oneInSoMany;
    private final ExecutorService workers = Executors.newFixedThreadPool(WORKERS,
            Thread.ofPlatform().daemon().name("traveller-", 1).factory());
    private final Map<Count, LongAdder> counts = new EnumMap<>(Count.class);
    private final ConcurrentLinkedQueue<Long> waitsMs = new ConcurrentLinkedQueue<>();
    private final List<Event> events = new ArrayList<>();

    private volatile long start = System.nanoTime();
    private volatile long end;
    private volatile boolean paymentsDown;
    private volatile boolean sameAnswers = true;

    /** @param oneInSoMany how many travellers it takes until one of them confirms twice, 1 for everybody */
    Experiment(Meltemi meltemi, int oneInSoMany) {
        this.meltemi = meltemi;
        this.oneInSoMany = oneInSoMany;
        for (Count count : Count.values()) {
            counts.put(count, new LongAdder());
        }
    }

    // ---------- What a traveller does ----------

    /** @return the ticket, or null when no seat was left */
    CompletableFuture<Booking> buy(String who, String flight) {
        return findSeat(who, flight).thenCompose(hold ->
                hold == null ? CompletableFuture.completedFuture(null) : payAndConfirm(who, hold.holdId()));
    }

    /** Chooses any free seat, and another one when somebody was faster. */
    CompletableFuture<Hold> findSeat(String who, String flight) {
        return look(flight).thenCompose(free -> {
            if (free.isEmpty()) {
                add(Count.TOLD_SOLD_OUT, 1);
                return CompletableFuture.completedFuture(null);
            }
            String seat = free.get(ThreadLocalRandom.current().nextInt(free.size()));
            return hold(who, flight, seat).thenCompose(hold ->
                    hold != null ? CompletableFuture.completedFuture(hold) : findSeat(who, flight));
        });
    }

    /** @return the hold, or null when somebody else has the seat */
    CompletableFuture<Hold> hold(String who, String flight, String seat) {
        String key = UUID.randomUUID().toString();
        return ask(true, () -> {
            try {
                return meltemi.holds().hold(who, key, flight, seat);
            } catch (ApiException e) {
                if (!"SEAT_UNAVAILABLE".equals(e.getMessage())) {
                    throw e;
                }
                add(Count.SEAT_WAS_TAKEN, 1);
                return null;
            }
        });
    }

    CompletableFuture<Booking> payAndConfirm(String who, String holdId) {
        return ask(true, () -> pay(who, holdId)).thenCompose(payment -> {
            String key = UUID.randomUUID().toString();
            BookingRequest request = new BookingRequest(payment.id(), List.of(
                    new BookingRequest.Ticket(holdId, new Passenger("Traveller " + who, "SM0000001"))));
            Callable<Booking> confirm = () -> meltemi.bookings().confirm(who, key, request).getFirst();
            return ask(true, confirm).thenCompose(ticket -> {
                add(Count.TICKETS, 1);
                if (ThreadLocalRandom.current().nextInt(oneInSoMany) > 0) {
                    return CompletableFuture.completedFuture(ticket);
                }
                // Some of them never hear the first answer, so they ask again
                return ask(true, confirm).thenApply(again -> {
                    add(Count.CONFIRMED_TWICE, 1);
                    if (!again.code().equals(ticket.code())) {
                        sameAnswers = false;
                    }
                    return again;
                });
            });
        });
    }

    /** Presses the button twice, as impatient people do. */
    CompletableFuture<Void> cancelTwice(Booking ticket) {
        return CompletableFuture.allOf(cancel(ticket), cancel(ticket));
    }

    CompletableFuture<Void> cancel(Booking ticket) {
        String key = UUID.randomUUID().toString();
        return ask(true, () -> {
            try {
                meltemi.bookings().cancel(ticket.userId(), key, ticket.code());
                add(Count.CANCELLED, 1);
                add(Count.REFUNDED_CENTS, ticket.priceCents());
            } catch (ApiException e) {
                if (!"ALREADY_CANCELLED".equals(e.getMessage())) {
                    throw e;
                }
                add(Count.ALREADY_CANCELLED, 1);
            }
            return null;
        });
    }

    private CompletableFuture<List<String>> look(String flight) {
        return ask(false, () -> {
            Instant now = meltemi.clock().instant();
            return meltemi.flights().findByCode(flight).orElseThrow().seats().stream()
                    .filter(seat -> seat.isFree(now)).map(Seat::number).toList();
        });
    }

    /** While the bank is away, half of the requests do not reach it, and the answers of the others get lost. */
    private Payment pay(String who, String holdId) {
        PaymentRequest request = new PaymentRequest(List.of(holdId), CARD);
        if (paymentsDown) {
            if (ThreadLocalRandom.current().nextBoolean()) {
                meltemi.payments().authorize(who, request);
                add(Count.UNHEARD_PAYMENTS, 1);
            }
            throw new NoAnswer();
        }
        return meltemi.payments().authorize(who, request);
    }

    void setPaymentsDown(boolean down) {
        paymentsDown = down;
    }

    // ---------- How a traveller waits ----------

    /** @param measured false for looking around, which changes nothing */
    private <T> CompletableFuture<T> ask(boolean measured, Callable<T> question) {
        CompletableFuture<T> answer = new CompletableFuture<>();
        attempt(workers, question, answer, measured ? System.nanoTime() : 0, 1);
        return answer;
    }

    /** Everybody who asks waits in one line for a free worker, like at a real server. The waiting counts too. */
    private <T> void attempt(Executor line, Callable<T> question, CompletableFuture<T> answer, long askedAt,
            int number) {
        line.execute(() -> {
            try {
                T result = SimulatedSpace.inside(question);
                if (askedAt != 0) {
                    waitsMs.add(TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - askedAt));
                }
                answer.complete(result);
            } catch (Exception e) {
                boolean refused = e instanceof ApiException && !"BUSY".equals(e.getMessage());
                if (refused || number == MOST_ATTEMPTS) {
                    answer.completeExceptionally(e);
                    return;
                }
                add(Count.ASKED_AGAIN, 1);
                long pause = ThreadLocalRandom.current().nextLong(200, 600);
                attempt(CompletableFuture.delayedExecutor(pause, TimeUnit.MILLISECONDS, workers), question, answer,
                        askedAt, number + 1);
            }
        });
    }

    /** Nobody knows whether the work was done. */
    private static class NoAnswer extends RuntimeException {
    }

    // ---------- What we learn ----------

    /** Forgets how long the preparations took. */
    void startClock() {
        waitsMs.clear();
        start = System.nanoTime();
    }

    void stopClock() {
        end = System.nanoTime();
    }

    long elapsedMs() {
        return TimeUnit.NANOSECONDS.toMillis((end != 0 ? end : System.nanoTime()) - start);
    }

    void tell(Happening what, String who, String detail, Long tookMs) {
        synchronized (events) {
            events.add(new Event(elapsedMs(), what, who, detail, tookMs));
        }
    }

    void tell(Happening what) {
        tell(what, null, null, null);
    }

    List<Event> events() {
        synchronized (events) {
            return List.copyOf(events);
        }
    }

    boolean gaveTheSameAnswerTwice() {
        return sameAnswers;
    }

    long count(Count count) {
        return counts.get(count).sum();
    }

    /** Only the ones that happened. */
    Map<String, Long> counts() {
        Map<String, Long> happened = new LinkedHashMap<>();
        counts.forEach((count, number) -> {
            if (number.sum() > 0) {
                happened.put(count.name(), number.sum());
            }
        });
        return happened;
    }

    Speed speed() {
        long[] sorted = waitsMs.stream().mapToLong(Long::longValue).sorted().toArray();
        if (sorted.length == 0) {
            return new Speed(0, 0, 0, 0, 0, 0);
        }
        return new Speed(sorted.length, Math.round(sorted.length * 1_000.0 / Math.max(1, elapsedMs())),
                share(sorted, 50), share(sorted, 95), share(sorted, 99), sorted[sorted.length - 1]);
    }

    /** The time in which this part of the answers arrived. */
    private static long share(long[] sorted, int percent) {
        return sorted[Math.max(0, (int) Math.ceil(sorted.length * percent / 100.0) - 1)];
    }

    private void add(Count count, long number) {
        counts.get(count).add(number);
    }

    @Override
    public void close() {
        workers.shutdownNow();
    }
}
