package io.github.pdrikos21.meltemi.bookings;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

/** Confirms a hold that is already paid. */
record BookingRequest(@NotNull String holdId, @NotNull String paymentId, @NotNull @Valid Passenger passenger) {
}
