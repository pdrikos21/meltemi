package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;

/**
 * A flight with counted seats. MongoDB does the counting, so the seats of a flight never leave it.
 *
 * @param priceCents       the price of a usual seat
 * @param lowestPriceCents the price of the cheapest seat that is still free
 * @param bookedLegroom    how many of the booked seats have more legroom, because they cost more
 */
record FlightSummary(String code, Airport origin, Airport destination, Instant departureAt, int durationMinutes,
        long priceCents, long lowestPriceCents, int availableSeats, int heldSeats, int bookedSeats,
        int bookedLegroom) {

    /** What the passengers of the booked seats paid. The price of a flight cannot change after the first of them. */
    long soldCents() {
        return bookedSeats * priceCents + bookedLegroom * Aircraft.forFlightOf(durationMinutes).legroomCents();
    }
}
