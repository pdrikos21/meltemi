package io.github.pdrikos21.meltemi.bookings;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.config.Transactions;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.inventory.HeldSeat;
import io.github.pdrikos21.meltemi.inventory.HeldSeats;
import io.github.pdrikos21.meltemi.payments.Payment;
import io.github.pdrikos21.meltemi.payments.PaymentService;
import io.github.pdrikos21.meltemi.web.ApiException;

/** Turns a paid hold into a booking. */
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
            return transactions.run(() -> earlier(requestId, request), () -> create(held, requestId, request));
        } catch (HoldEnded e) {
            // Usually too late, but maybe the same request was faster a moment ago
            return earlier(requestId, request).orElseThrow(() -> tooLate(userId, request));
        }
    }

    Booking find(String userId, String code) {
        return bookings.findByCodeAndUserId(code, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BOOKING_NOT_FOUND"));
    }

    /** The booking that the same request already made. */
    private Optional<Booking> earlier(String requestId, BookingRequest request) {
        Optional<Booking> booking = Optional.ofNullable(mongo.findById(requestId, CompletedRequest.class))
                .flatMap(completed -> bookings.findByCode(completed.bookingCode()));
        if (booking.isPresent() && !booking.get().matches(request)) {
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
        Booking booking = bookings.insert(new Booking(null, BookingCode.random(), held.userId(), held.holdId(),
                flight.code(), flight.origin(), flight.destination(), flight.departureAt(), flight.durationMinutes(),
                held.seat(), request.passenger(), payment.amountCents(), payment.id(), payment.cardLast4(),
                BookingStatus.CONFIRMED, now));
        mongo.insert(new CompletedRequest(requestId, booking.code(), now.plus(REMEMBER_REQUESTS)));
        mongo.insert(OutboxEvent.bookingConfirmed(booking));
        return booking;
    }

    private ApiException tooLate(String userId, BookingRequest request) {
        payments.voidUnused(userId, request.paymentId());
        return new ApiException(HttpStatus.CONFLICT,
                bookings.existsByHoldIdAndUserId(request.holdId(), userId) ? "ALREADY_BOOKED" : "HOLD_ENDED");
    }

    /** Leaves the transaction, so that everything it wrote disappears. */
    private static class HoldEnded extends RuntimeException {
    }
}
