package io.github.pdrikos21.meltemi.bookings;

/** The two ends of a passenger's history by price. Both are null when there is no booking. */
record Extremes(BookingView mostExpensive, BookingView cheapest) {
}
