package io.github.pdrikos21.meltemi.bookings;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * One scan at a gate.
 *
 * @param ticket the token of the QR code, or the booking code when somebody has to type it
 * @param scanId stays the same when the gate repeats a scan whose answer was lost
 */
record BoardingRequest(@NotBlank @Size(max = 64) String ticket, @NotBlank @Size(max = 64) String scanId) {
}
