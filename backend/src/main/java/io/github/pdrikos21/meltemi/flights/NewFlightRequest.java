package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

/** @param departure local time at the origin, for example 2027-08-13T10:00 */
record NewFlightRequest(
        @NotNull Airport origin,
        @NotNull Airport destination,
        @NotNull LocalDateTime departure,
        @Positive @Max(1_440) int durationMinutes,
        @Positive @Max(PriceRequest.MAX_CENTS) long priceCents) {
}
