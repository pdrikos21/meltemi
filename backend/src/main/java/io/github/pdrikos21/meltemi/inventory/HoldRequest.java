package io.github.pdrikos21.meltemi.inventory;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * What a passenger asked for, written down before the seat is taken.
 *
 * <p>The hold id and the end time are fixed here, so a repeated request can only find the same hold.
 *
 * @param requestKey account and Idempotency-Key together, unique
 * @param completed  true once the seat was taken. A repeated request then never takes it again
 * @param deleteAt   when MongoDB may forget the request
 */
@Document("hold_requests")
record HoldRequest(@Id String holdId, String requestKey, String userId, String flightCode, String seat,
        Instant expiresAt, boolean completed, Instant deleteAt) {
}
