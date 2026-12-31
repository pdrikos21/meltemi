package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;
import java.time.LocalDateTime;

import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Stage;

/**
 * A ticket, as its owner sees it.
 *
 * @param tripCode       the same for all tickets that were bought together
 * @param tripSize       how many they are
 * @param boardingToken  what the QR code of the ticket holds
 * @param departure      local time at the origin
 * @param arrival        local time at the destination
 * @param passportEnding last three characters, enough to recognise the passport
 * @param checkedIn      true after the check-in
 * @param boarded        true after the ticket passed the gate
 * @param canCheckIn     true from one day before the departure until the gate closes
 * @param canCancel      true until the gate closes, the passenger boards or the booking is cancelled
 */
record BookingView(String code, String tripCode, int tripSize, String boardingToken, BookingStatus status,
        String flightCode, Airport origin, Airport destination,
        LocalDateTime departure, LocalDateTime arrival, int durationMinutes, String seat, String passenger,
        String passportEnding, long priceCents, String cardLast4, Instant bookedAt, Instant cancelledAt,
        boolean checkedIn, boolean boarded, boolean canCheckIn, boolean canCancel) {

    static BookingView of(Booking booking, Stage stage) {
        Instant arrivalAt = booking.departureAt().plusSeconds(booking.durationMinutes() * 60L);
        String passport = booking.passenger().passport();
        return new BookingView(booking.code(), booking.tripCode(), booking.tripSize(), booking.boardingToken(),
                booking.status(), booking.flightCode(), booking.origin(), booking.destination(),
                booking.departureAt().atZone(booking.origin().zone()).toLocalDateTime(),
                arrivalAt.atZone(booking.destination().zone()).toLocalDateTime(), booking.durationMinutes(),
                booking.seat(), booking.passenger().fullName(), passport.substring(passport.length() - 3),
                booking.priceCents(), booking.cardLast4(), booking.bookedAt(), booking.cancelledAt(),
                booking.checkedInAt() != null, booking.boardedAt() != null, booking.canCheckIn(stage),
                booking.canCancel(stage));
    }
}
