package io.github.pdrikos21.meltemi.bookings;

import java.time.LocalDateTime;

/**
 * What the gate shows after a scan. Only BOARDED lets the passenger through.
 *
 * @param flightCode the flight of the ticket, which is another one when the passenger stands at the wrong gate
 * @param boardedAt  local time at the airport, when the ticket has been used
 */
record BoardingResult(Result result, String flightCode, String seat, String passenger, LocalDateTime boardedAt) {

    enum Result {
        BOARDED, ALREADY_BOARDED, NOT_CHECKED_IN, WRONG_FLIGHT, CANCELLED, BOARDING_NOT_OPEN, GATE_CLOSED
    }

    static BoardingResult of(Result result, Booking booking) {
        return new BoardingResult(result, booking.flightCode(), booking.seat(), booking.passenger().fullName(),
                booking.boardedAt() == null ? null
                        : LocalDateTime.ofInstant(booking.boardedAt(), booking.origin().zone()));
    }
}
