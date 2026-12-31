package io.github.pdrikos21.meltemi.inventory;

import java.time.Instant;

import io.github.pdrikos21.meltemi.flights.Flight;

/** A seat that a passenger holds right now, with everything that a payment and a ticket need to know. */
public record HeldSeat(String holdId, String userId, Flight flight, String seat, Instant expiresAt) {

    /** It cannot change any more, because the price of a flight is fixed while somebody holds a seat of it. */
    public long priceCents() {
        return flight.priceCentsOf(seat);
    }
}
