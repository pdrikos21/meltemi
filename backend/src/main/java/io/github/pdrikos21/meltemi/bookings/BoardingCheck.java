package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;
import java.time.LocalDateTime;

import io.github.pdrikos21.meltemi.flights.Airport;

/**
 * What the person at the gate sees after scanning a ticket.
 *
 * <p>Everybody with a photo of the QR code can see this too, so it has no booking code, no passport
 * and only the first letter of the last name.
 *
 * @param departure local time at the origin
 */
record BoardingCheck(Result result, String flightCode, Airport origin, Airport destination, LocalDateTime departure,
        String seat, String passenger) {

    enum Result {
        VALID, CANCELLED, DEPARTED
    }

    static BoardingCheck of(Booking booking, Instant now) {
        Result result = booking.status() == BookingStatus.CANCELLED ? Result.CANCELLED
                : booking.departureAt().isAfter(now) ? Result.VALID : Result.DEPARTED;
        return new BoardingCheck(result, booking.flightCode(), booking.origin(), booking.destination(),
                booking.departureAt().atZone(booking.origin().zone()).toLocalDateTime(), booking.seat(),
                shortName(booking.passenger().fullName()));
    }

    /** Maria Papadaki becomes Maria P. */
    static String shortName(String fullName) {
        String[] words = fullName.trim().split("\\s+");
        if (words.length == 1) {
            return words[0];
        }
        return words[0] + " " + Character.toString(words[words.length - 1].codePointAt(0)) + ".";
    }
}
