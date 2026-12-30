package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * Remembers which trip a request made, or which ticket it cancelled. It is saved in the same transaction as the change.
 *
 * @param id          account, operation and Idempotency-Key together
 * @param bookingCode the ticket. For a new trip it is the first one, whose code all the others know
 * @param deleteAt    when MongoDB may forget the request
 */
@Document("completed_requests")
record CompletedRequest(@Id String id, String bookingCode, Instant deleteAt) {
}
