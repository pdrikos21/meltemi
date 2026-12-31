package io.github.pdrikos21.meltemi.bookings;

import java.time.LocalDateTime;

import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Stage;

/**
 * What anybody sees who opens the QR code of a ticket. It only looks; the gate uses the ticket, see BoardingService.
 *
 * <p>Everybody with a photo of the QR code can see this too, so it has no booking code, no passport
 * and only the first letter of the last name.
 *
 * @param departure local time at the origin
 */
record BoardingCheck(Result result, String flightCode, Airport origin, Airport destination, LocalDateTime departure,
        String seat, String passenger) {

    enum Result {
        VALID, NOT_CHECKED_IN, BOARDED, CANCELLED, GATE_CLOSED, DEPARTED
    }

    static BoardingCheck of(Booking booking, Stage stage) {
        return new BoardingCheck(resultOf(booking, stage), booking.flightCode(), booking.origin(),
                booking.destination(),
                booking.departureAt().atZone(booking.origin().zone()).toLocalDateTime(), booking.seat(),
                shortName(booking.passenger().fullName()));
    }

    private static Result resultOf(Booking booking, Stage stage) {
        if (booking.status() == BookingStatus.CANCELLED) {
            return Result.CANCELLED;
        }
        if (booking.boardedAt() != null) {
            return Result.BOARDED;
        }
        if (stage.compareTo(Stage.GATE_CLOSED) >= 0) {
            return stage == Stage.GATE_CLOSED ? Result.GATE_CLOSED : Result.DEPARTED;
        }
        return booking.checkedInAt() == null ? Result.NOT_CHECKED_IN : Result.VALID;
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
