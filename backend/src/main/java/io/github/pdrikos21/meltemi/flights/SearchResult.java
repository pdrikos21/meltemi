package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;

/**
 * A flight that a passenger can book.
 *
 * @param departure local time at the origin
 * @param arrival   local time at the destination
 */
public record SearchResult(String code, Airport origin, Airport destination, LocalDateTime departure, LocalDateTime arrival,
        int durationMinutes, long priceCents, int availableSeats) {

    /** @param availableSeats how many seats are free at this moment */
    public static SearchResult of(Flight flight, int availableSeats) {
        return of(new FlightSummary(flight.code(), flight.origin(), flight.destination(), flight.departureAt(),
                flight.durationMinutes(), flight.priceCents(), availableSeats, 0, 0));
    }

    static SearchResult of(FlightSummary summary) {
        FlightView flight = FlightView.of(summary);
        return new SearchResult(flight.code(), flight.origin(), flight.destination(), flight.departure(),
                flight.arrival(), flight.durationMinutes(), flight.priceCents(), flight.availableSeats());
    }
}
