package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;

/**
 * One seat of one flight, for example 12A.
 *
 * @param holdId    which hold keeps or bought the seat, null when it is available
 * @param holderId  account that keeps or bought the seat, null when it is available
 * @param expiresAt when the hold ends, null for a sold seat. After it the seat is free, even if the state says HELD
 */
public record Seat(String number, SeatState state, String holdId, String holderId, Instant expiresAt) {

    static Seat available(String number) {
        return new Seat(number, SeatState.AVAILABLE, null, null, null);
    }

    /** The same rule as SeatConditions.free, for a seat that we have already read. */
    public boolean isFree(Instant now) {
        return state == SeatState.AVAILABLE || state == SeatState.HELD && !expiresAt.isAfter(now);
    }
}
