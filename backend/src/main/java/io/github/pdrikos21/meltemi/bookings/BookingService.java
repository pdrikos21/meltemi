package io.github.pdrikos21.meltemi.bookings;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.config.Transactions;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.Operations;
import io.github.pdrikos21.meltemi.flights.Stage;
import io.github.pdrikos21.meltemi.inventory.HeldSeat;
import io.github.pdrikos21.meltemi.inventory.HeldSeats;
import io.github.pdrikos21.meltemi.monitoring.Measurements;
import io.github.pdrikos21.meltemi.payments.Payment;
import io.github.pdrikos21.meltemi.payments.PaymentService;
import io.github.pdrikos21.meltemi.web.ApiException;

/** Turns paid holds into tickets, and a ticket back into a free seat. */
@Service
public class BookingService {

    private static final Duration REMEMBER_REQUESTS = Duration.ofDays(1);

    private final HeldSeats heldSeats;
    private final PaymentService payments;
    private final BookingRepository bookings;
    private final MongoTemplate mongo;
    private final Transactions transactions;
    private final Clock clock;
    private final Operations operations;
    private final Measurements measurements;

    BookingService(HeldSeats heldSeats, PaymentService payments, BookingRepository bookings, MongoTemplate mongo,
            Transactions transactions, Clock clock, Operations operations, Measurements measurements) {
        this.heldSeats = heldSeats;
        this.payments = payments;
        this.bookings = bookings;
        this.mongo = mongo;
        this.transactions = transactions;
        this.clock = clock;
        this.operations = operations;
        this.measurements = measurements;
    }

    /**
     * Sells every seat of the request, or none of them.
     *
     * @param key stays the same when the web app repeats a request whose answer was lost
     */
    public List<Booking> confirm(String userId, String key, BookingRequest request) {
        String requestId = userId + "|confirm|" + key;
        try {
            List<HeldSeat> held = heldSeats.findAll(userId, request.holdIds()).orElseThrow(HoldEnded::new);
            List<String> flights = held.stream().map(seat -> seat.flight().code()).toList();
            return transactions.run(flights, () -> earlierTrip(requestId, request),
                    () -> create(held, requestId, request), trip -> measurements.ticketsSold(trip.size()));
        } catch (HoldEnded e) {
            // Usually too late, but maybe the same request was faster a moment ago
            return earlierTrip(requestId, request).orElseThrow(() -> tooLate(userId, request));
        }
    }

    /** Frees the seat and gives the money back, once, however many requests arrive. */
    public Booking cancel(String userId, String key, String code) {
        String requestId = userId + "|cancel|" + key;
        Booking booking = find(userId, code);
        try {
            return transactions.run(List.of(booking.flightCode()), () -> earlierCancellation(requestId, code),
                    () -> cancelNow(booking, requestId), cancelled -> measurements.ticketCancelled());
        } catch (SeatNotSold e) {
            // Usually a second cancellation, but maybe the same request was faster a moment ago
            return earlierCancellation(requestId, code)
                    .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "ALREADY_CANCELLED"));
        }
    }

    Booking find(String userId, String code) {
        return bookings.findByCodeAndUserId(code, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND"));
    }

    List<Booking> trip(String userId, String tripCode) {
        List<Booking> trip = bookings.findByTripCodeOrderByDepartureAtAscIdAsc(tripCode).stream()
                .filter(booking -> booking.userId().equals(userId)).toList();
        if (trip.isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND");
        }
        return trip;
    }

    /** The trip that the same request already bought. */
    private Optional<List<Booking>> earlierTrip(String requestId, BookingRequest request) {
        return earlierCode(requestId).map(bookings::findByTripCodeOrderByDepartureAtAscIdAsc).map(trip -> {
            Set<BookingRequest.Ticket> sold = trip.stream()
                    .map(booking -> new BookingRequest.Ticket(booking.holdId(), booking.passenger()))
                    .collect(Collectors.toSet());
            checkSameRequest(sold.equals(new HashSet<>(request.tickets()))
                    && trip.getFirst().paymentId().equals(request.paymentId()));
            return trip;
        });
    }

    /** The ticket that the same request already cancelled. */
    private Optional<Booking> earlierCancellation(String requestId, String code) {
        return earlierCode(requestId).flatMap(done -> {
            checkSameRequest(done.equals(code));
            return bookings.findByCode(done);
        });
    }

    private Optional<String> earlierCode(String requestId) {
        return Optional.ofNullable(mongo.findById(requestId, CompletedRequest.class))
                .map(CompletedRequest::bookingCode);
    }

    private static void checkSameRequest(boolean same) {
        if (!same) {
            throw new ApiException(HttpStatus.CONFLICT, "IDEMPOTENCY_KEY_REUSED");
        }
    }

    /** Runs in a transaction: the seats, the payment, the tickets, the key and the news are saved together. */
    private List<Booking> create(List<HeldSeat> held, String requestId, BookingRequest request) {
        // The flights come first, because they are where simultaneous requests meet
        for (HeldSeat seat : held) {
            if (!heldSeats.book(seat)) {
                throw new HoldEnded();
            }
        }
        Payment payment = payments.capture(held.getFirst().userId(), request.holdIds(), request.paymentId())
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "PAYMENT_NOT_VALID"));
        // MongoDB keeps milliseconds, and the first answer must be equal to the repeated one
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        String tripCode = BookingCode.random();
        List<Booking> trip = new ArrayList<>();
        for (int i = 0; i < held.size(); i++) {
            HeldSeat seat = held.get(i);
            Flight flight = seat.flight();
            Booking booking = bookings.insert(new Booking(null, i == 0 ? tripCode : BookingCode.random(), tripCode,
                    held.size(), BoardingToken.random(), seat.userId(), seat.holdId(), flight.code(), flight.origin(),
                    flight.destination(), flight.departureAt(), flight.durationMinutes(), seat.seat(),
                    request.tickets().get(i).passenger(), seat.priceCents(), payment.id(), payment.cardLast4(),
                    BookingStatus.CONFIRMED, now, null, null, null, null));
            mongo.insert(OutboxEvent.bookingConfirmed(booking));
            trip.add(booking);
        }
        mongo.insert(new CompletedRequest(requestId, tripCode, now.plus(REMEMBER_REQUESTS)));
        // The same order as in the repository, so a repeated request gets the same answer
        trip.sort(Comparator.comparing(Booking::departureAt).thenComparing(Booking::id));
        return trip;
    }

    /** Runs in a transaction: the seat, the refund, the booking, the key and the news are saved together. */
    private Booking cancelNow(Booking booking, String requestId) {
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        Stage stage = operations.stageOf(booking.flightCode());
        if (stage.compareTo(Stage.GATE_CLOSED) >= 0) {
            throw new ApiException(HttpStatus.CONFLICT,
                    stage == Stage.GATE_CLOSED ? "GATE_CLOSED" : "FLIGHT_DEPARTED");
        }
        // The hold id proves that the seat is still sold to this booking and not to the next passenger
        if (!heldSeats.takeBack(booking.flightCode(), booking.seat(), booking.holdId())) {
            throw new SeatNotSold();
        }
        // The gate may scan the ticket at the same moment, and only one of the two can win
        Booking cancelled = mongo.findAndModify(
                Query.query(Criteria.where("id").is(booking.id()).and("boardedAt").is(null)),
                new Update().set("status", BookingStatus.CANCELLED).set("cancelledAt", now),
                FindAndModifyOptions.options().returnNew(true), Booking.class);
        if (cancelled == null) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_BOARDED");
        }
        payments.refund(booking.paymentId(), booking.priceCents());
        mongo.insert(new CompletedRequest(requestId, booking.code(), now.plus(REMEMBER_REQUESTS)));
        mongo.insert(OutboxEvent.bookingCancelled(cancelled));
        return cancelled;
    }

    private ApiException tooLate(String userId, BookingRequest request) {
        payments.voidUnused(userId, request.paymentId());
        return new ApiException(HttpStatus.CONFLICT,
                bookings.existsByHoldIdInAndUserId(request.holdIds(), userId) ? "ALREADY_BOOKED" : "HOLD_ENDED");
    }

    /** Leaves the transaction, so that everything it wrote disappears. */
    private static class HoldEnded extends RuntimeException {
    }

    private static class SeatNotSold extends RuntimeException {
    }
}
