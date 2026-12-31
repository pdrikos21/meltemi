package io.github.pdrikos21.meltemi.flights;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;

/**
 * What an administrator decides about one flight.
 *
 * @param delayMinutes null lets the airline decide again
 * @param gate         null gives the flight its usual gate again
 */
record OperationsRequest(
        @Min(0) @Max(Operations.MAX_DELAY_MINUTES) Integer delayMinutes,
        @Pattern(regexp = "[A-Z]?[1-9][0-9]?") String gate) {
}
