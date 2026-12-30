package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Remembers which booking a request made or cancelled. It is saved in the same transaction as the change.
 *
 * @param id       account, operation and Idempotency-Key together
 * @param deleteAt when MongoDB may forget the request
 */
@Document("completed_requests")
record CompletedRequest(@Id String id, String bookingCode, Instant deleteAt) {
}
