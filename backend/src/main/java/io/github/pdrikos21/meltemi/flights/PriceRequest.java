package io.github.pdrikos21.meltemi.flights;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Positive;

record PriceRequest(@Positive @Max(MAX_CENTS) long priceCents) {

    static final long MAX_CENTS = 1_000_000;
}
