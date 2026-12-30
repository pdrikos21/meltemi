package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDate;

/**
 * A city that a passenger can still fly to.
 *
 * @param lowestPriceCents the best price of the coming weeks
 * @param date             the first day with that price, at the origin
 * @param durationMinutes  how long that flight takes
 */
record Destination(Airport airport, long lowestPriceCents, LocalDate date, int durationMinutes) {

    static Destination of(FlightSummary flight) {
        return new Destination(flight.destination(), flight.priceCents(),
                LocalDate.ofInstant(flight.departureAt(), flight.origin().zone()), flight.durationMinutes());
    }
}
