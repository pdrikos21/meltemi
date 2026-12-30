package io.github.pdrikos21.meltemi.inventory;

import java.time.Instant;

/** A seat that waits for its passenger to pay. */
record Hold(String holdId, String seat, Instant expiresAt) {
}
