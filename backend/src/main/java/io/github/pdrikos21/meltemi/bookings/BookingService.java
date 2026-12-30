package io.github.pdrikos21.meltemi.bookings;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.function.Predicate;

import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.config.Transactions;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.inventory.HeldSeat;
import io.github.pdrikos21.meltemi.inventory.HeldSeats;
import io.github.pdrikos21.meltemi.payments.Payment;
import io.github.pdrikos21.meltemi.payments.PaymentService;
import io.github.pdrikos21.meltemi.web.ApiException;

/** Turns a paid hold into a booking, and a booking back into a free seat. */
@Service
class BookingService {

    private static final Duration REMEMBER_REQUESTS = Duration.ofDays(1);

    private final HeldSeats heldSeats;
    private final PaymentService payments;
    private final BookingRepository bookings;
    private final MongoTemplate mongo;
    private final Transactions transactions;
    private final Clock clock;

    BookingService(HeldSeats heldSeats, PaymentService payments, BookingRepository bookings, MongoTemplate mongo,
            Transactions transactions, Clock clock) {
        this.heldSeats = heldSeats;
        this.payments = payments;
        this.bookings = bookings;
        this.mongo = mongo;
        this.transactions = transactions;
        this.clock = clock;
    }

    /** @param key stays the same when the web app repeats a request whose answer was lost */
    Booking confirm(String userId, String key, BookingRequest request) {
        String requestId = userId + "|confirm|" + key;
        try {
            HeldSeat held = heldSeats.find(userId, request.holdId()).orElseThrow(HoldEnded::new);
            return transactions.run(() -> earlier(requestId, booking -> booking.matches(request)),
                    () -> create(held, requestId, request));
        } catch (HoldEnded e) {
            // Usually too late, but maybe the same request was faster a moment ago
            return earlier(requestId, booking -> booking.matches(request))
                    .orElseThrow(() -> tooLate(userId, request));
        }
    }

    /** Frees the seat and gives the money back, once, however many requests arrive. */
    Booking cancel(String userId, String key, String code) {
        String requestId = userId + "|cancel|" + key;
        Booking booking = find(userId, code);
        try {
            return transactions.run(() -> earlier(requestId, done -> done.code().equals(code)),
                    () -> cancelNow(booking, requestId));
        } catch (SeatNotSold e) {
            // Usually a second cancellation, but maybe the same request was faster a moment ago
            return earlier(requestId, done -> done.code().equals(code))
                    .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "ALREADY_CANCELLED"));
        }
    }

    Booking find(String userId, String code) {
        return bookings.findByCodeAndUserId(code, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND"));
    }

    /**
     * The booking that the same request already made or cancelled.
     *
     * @param sameRequest false when the key was used before for something else
     */
    private Optional<Booking> earlier(String requestId, Predicate<Booking> sameRequest) {
        Optional<Booking> booking = Optional.ofNullable(mongo.findById(requestId, CompletedRequest.class))
                .flatMap(completed -> bookings.findByCode(completed.bookingCode()));
        if (booking.isPresent() && !sameRequest.test(booking.get())) {
            throw new ApiException(HttpStatus.CONFLICT, "IDEMPOTENCY_KEY_REUSED");
        }
        return booking;
    }

    /** Runs in a transaction: the seat, the payment, the booking, the key and the news are saved together. */
    private Booking create(HeldSeat held, String requestId, BookingRequest request) {
        // The flight comes first, because it is where simultaneous requests meet
        if (!heldSeats.book(held)) {
            throw new HoldEnded();
        }
        Payment payment = payments.capture(held.userId(), held.holdId(), request.paymentId())
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "PAYMENT_NOT_VALID"));
        // MongoDB keeps milliseconds, and the first answer must be equal to the repeated one
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        Flight flight = held.flight();
        Booking booking = bookings.insert(new Booking(null, BookingCode.random(), BoardingToken.random(),
                held.userId(), held.holdId(), flight.code(), flight.origin(), flight.destination(), flight.departureAt(), flight.durationMinutes(),
                held.seat(), request.passenger(), payment.amountCents(), payment.id(), payment.cardLast4(),
                BookingStatus.CONFIRMED, now, null));
        mongo.insert(new CompletedRequest(requestId, booking.code(), now.plus(REMEMBER_REQUESTS)));
        mongo.insert(OutboxEvent.bookingConfirmed(booking));
        return booking;
    }

    /** Runs in a transaction: the seat, the refund, the booking, the key and the news are saved together. */
    private Booking cancelNow(Booking booking, String requestId) {
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        if (!booking.departureAt().isAfter(now)) {
            throw new ApiException(HttpStatus.CONFLICT, "FLIGHT_DEPARTED");
        }
        // The hold id proves that the seat is still sold to this booking and not to the next passenger
        if (!heldSeats.takeBack(booking.flightCode(), booking.seat(), booking.holdId())) {
            throw new SeatNotSold();
        }
        payments.refund(booking.paymentId());
        Booking cancelled = mongo.findAndModify(Query.query(Criteria.where("id").is(booking.id())),
                new Update().set("status", BookingStatus.CANCELLED).set("cancelledAt", now),
                FindAndModifyOptions.options().returnNew(true), Booking.class);
        mongo.insert(new CompletedRequest(requestId, booking.code(), now.plus(REMEMBER_REQUESTS)));
        mongo.insert(OutboxEvent.bookingCancelled(cancelled));
        return cancelled;
    }

    private ApiException tooLate(String userId, BookingRequest request) {
        payments.voidUnused(userId, request.paymentId());
        return new ApiException(HttpStatus.CONFLICT,
                bookings.existsByHoldIdAndUserId(request.holdId(), userId) ? "ALREADY_BOOKED" : "HOLD_ENDED");
    }

    /** Leaves the transaction, so that everything it wrote disappears. */
    private static class HoldEnded extends RuntimeException {
    }

    private static class SeatNotSold extends RuntimeException {
    }
}
