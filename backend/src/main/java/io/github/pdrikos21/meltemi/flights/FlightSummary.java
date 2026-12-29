package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;

/** A flight with counted seats. MongoDB does the counting, so 220 seats per flight never leave it. */
record FlightSummary(String code, Airport origin, Airport destination, Instant departureAt, int durationMinutes,
        long priceCents, int availableSeats, int heldSeats, int bookedSeats) {
}
