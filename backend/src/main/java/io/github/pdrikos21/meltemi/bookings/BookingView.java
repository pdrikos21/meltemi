package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;
import java.time.LocalDateTime;

import io.github.pdrikos21.meltemi.flights.Airport;

/**
 * A ticket, as its owner sees it.
 *
 * @param tripCode       the same for all tickets that were bought together
 * @param tripSize       how many they are
 * @param boardingToken  what the QR code of the ticket holds
 * @param departure      local time at the origin
 * @param arrival        local time at the destination
 * @param passportEnding last three characters, enough to recognise the passport
 * @param canCancel      true until the flight departs or the booking is cancelled
 */
record BookingView(String code, String tripCode, int tripSize, String boardingToken, BookingStatus status,
        String flightCode, Airport origin, Airport destination,
        LocalDateTime departure, LocalDateTime arrival, int durationMinutes, String seat, String passenger,
        String passportEnding, long priceCents, String cardLast4, Instant bookedAt, Instant cancelledAt,
        boolean canCancel) {

    static BookingView of(Booking booking, Instant now) {
        Instant arrivalAt = booking.departureAt().plusSeconds(booking.durationMinutes() * 60L);
        String passport = booking.passenger().passport();
        return new BookingView(booking.code(), booking.tripCode(), booking.tripSize(), booking.boardingToken(),
                booking.status(), booking.flightCode(), booking.origin(), booking.destination(),
                booking.departureAt().atZone(booking.origin().zone()).toLocalDateTime(),
                arrivalAt.atZone(booking.destination().zone()).toLocalDateTime(), booking.durationMinutes(),
                booking.seat(), booking.passenger().fullName(), passport.substring(passport.length() - 3),
                booking.priceCents(), booking.cardLast4(), booking.bookedAt(), booking.cancelledAt(),
                booking.status() == BookingStatus.CONFIRMED && booking.departureAt().isAfter(now));
    }
}
