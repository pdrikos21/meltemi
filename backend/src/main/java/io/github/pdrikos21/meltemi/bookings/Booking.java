package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Stage;

/**
 * A sold seat. It copies the details of the flight, so a ticket always shows what the passenger bought.
 *
 * @param code          what the passenger reads on the ticket, unique
 * @param tripCode      the same for all tickets of one payment: the code of the first of them
 * @param tripSize      how many tickets were bought together
 * @param boardingToken the secret of the QR code, unique
 * @param holdId        the hold that became this booking, unique
 * @param priceCents    the amount that was really paid
 * @param cancelledAt   when the passenger cancelled it, otherwise null
 * @param checkedInAt   when the passenger checked in, in the time of the airline, otherwise null
 * @param boardedAt     when the ticket passed the gate, in the time of the airline, otherwise null
 * @param scanId        the scan that let the passenger through
 */
@Document("bookings")
public record Booking(
        @Id String id,
        String code,
        String tripCode,
        int tripSize,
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
        Instant cancelledAt,
        Instant checkedInAt,
        Instant boardedAt,
        String scanId) {

    /** From one day before the departure until the gate closes. */
    boolean canCheckIn(Stage stage) {
        return status == BookingStatus.CONFIRMED && checkedInAt == null
                && (stage == Stage.CHECK_IN_OPEN || stage == Stage.BOARDING);
    }

    /** Until the gate closes, but nobody can give back a seat after boarding. */
    boolean canCancel(Stage stage) {
        return status == BookingStatus.CONFIRMED && boardedAt == null && stage.compareTo(Stage.GATE_CLOSED) < 0;
    }
}
