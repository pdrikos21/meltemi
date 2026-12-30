package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import io.github.pdrikos21.meltemi.flights.Airport;

/**
 * A sold seat. It copies the details of the flight, so a ticket always shows what the passenger bought.
 *
 * @param code          what the passenger reads on the ticket, unique
 * @param boardingToken the secret of the QR code, unique
 * @param holdId        the hold that became this booking, unique
 * @param priceCents    the amount that was really paid
 * @param cancelledAt   when the passenger cancelled it, otherwise null
 */
@Document("bookings")
record Booking(
        @Id String id,
        String code,
        String boardingToken,
        String userId,
        String holdId,
        String flightCode,
        Airport origin,
        Airport destination,
        Instant departureAt,
        int durationMinutes,
        String seat,
        Passenger passenger,
        long priceCents,
        String paymentId,
        String cardLast4,
        BookingStatus status,
        Instant bookedAt,
        Instant cancelledAt) {

    /** True when a repeated request asks for exactly the same booking. */
    boolean matches(BookingRequest request) {
        return holdId.equals(request.holdId()) && paymentId.equals(request.paymentId())
                && passenger.equals(request.passenger());
    }
}
