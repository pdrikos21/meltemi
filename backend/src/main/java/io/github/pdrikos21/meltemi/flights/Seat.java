package io.github.pdrikos21.meltemi.flights;

/** One seat of one flight, for example 12A. */
public record Seat(String number, SeatState state) {
}
