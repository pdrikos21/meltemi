package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;
import java.time.LocalDateTime;

/**
 * A flight that a passenger can book.
 *
 * @param departure        local time at the origin
 * @param arrival          local time at the destination
 * @param priceCents       the price of a usual seat
 * @param lowestPriceCents the price of the cheapest free seat. It is higher when only seats with more legroom are left
 */
public record SearchResult(String code, Airport origin, Airport destination, LocalDateTime departure,
        LocalDateTime arrival, int durationMinutes, long priceCents, long lowestPriceCents, int availableSeats) {

    /** Counts the seats that are free at this moment. */
    public static SearchResult of(Flight flight, Instant now) {
        int available = (int) flight.seats().stream().filter(seat -> seat.isFree(now)).count();
        return of(flight.code(), flight.origin(), flight.destination(), flight.departureAt(),
                flight.durationMinutes(), flight.priceCents(), flight.lowestPriceCents(now), available);
    }

    static SearchResult of(FlightSummary flight) {
        return of(flight.code(), flight.origin(), flight.destination(), flight.departureAt(),
                flight.durationMinutes(), flight.priceCents(), flight.lowestPriceCents(), flight.availableSeats());
    }

    private static SearchResult of(String code, Airport origin, Airport destination, Instant departureAt,
            int durationMinutes, long priceCents, long lowestPriceCents, int availableSeats) {
        LocalTimes times = LocalTimes.of(origin, destination, departureAt, durationMinutes);
        return new SearchResult(code, origin, destination, times.departure(), times.arrival(), durationMinutes,
                priceCents, lowestPriceCents, availableSeats);
    }
}
