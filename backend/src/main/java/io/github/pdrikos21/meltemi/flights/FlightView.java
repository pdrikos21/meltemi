package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;

/**
 * A flight as the web app shows it.
 *
 * @param departure local time at the origin
 * @param arrival   local time at the destination
 */
record FlightView(String code, Airport origin, Airport destination, LocalDateTime departure, LocalDateTime arrival,
        int durationMinutes, long priceCents, int availableSeats, int heldSeats, int bookedSeats) {

    static FlightView of(FlightSummary flight) {
        return new FlightView(flight.code(), flight.origin(), flight.destination(),
                LocalDateTime.ofInstant(flight.departureAt(), flight.origin().zone()),
                LocalDateTime.ofInstant(flight.departureAt().plusSeconds(flight.durationMinutes() * 60L),
                        flight.destination().zone()),
                flight.durationMinutes(), flight.priceCents(), flight.availableSeats(), flight.heldSeats(),
                flight.bookedSeats());
    }
}
