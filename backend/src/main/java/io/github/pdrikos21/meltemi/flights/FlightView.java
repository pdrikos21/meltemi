package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;

/**
 * A flight as an administrator sees it.
 *
 * @param departure local time at the origin
 * @param arrival   local time at the destination
 * @param soldCents what the booked seats brought in
 */
record FlightView(String code, Airport origin, Airport destination, LocalDateTime departure, LocalDateTime arrival,
        int durationMinutes, long priceCents, int availableSeats, int heldSeats, int bookedSeats, long soldCents) {

    static FlightView of(FlightSummary flight) {
        LocalTimes times = LocalTimes.of(flight.origin(), flight.destination(), flight.departureAt(),
                flight.durationMinutes());
        return new FlightView(flight.code(), flight.origin(), flight.destination(), times.departure(), times.arrival(),
                flight.durationMinutes(), flight.priceCents(), flight.availableSeats(), flight.heldSeats(),
                flight.bookedSeats(), flight.soldCents());
    }
}
