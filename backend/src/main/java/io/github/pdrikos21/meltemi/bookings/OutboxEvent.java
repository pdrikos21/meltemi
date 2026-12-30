package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * News for the rest of the system, saved in the same transaction as the booking that it is about.
 *
 * <p>It names only the booking, so names and passports never travel in messages.
 *
 * @param publishedAt when it was sent, null while it waits
 */
@Document("outbox")
record OutboxEvent(@Id String id, String type, String bookingCode, Instant createdAt, Instant publishedAt) {

    static OutboxEvent bookingConfirmed(Booking booking) {
        return new OutboxEvent(null, "BOOKING_CONFIRMED", booking.code(), booking.bookedAt(), null);
    }

    static OutboxEvent bookingCancelled(Booking booking) {
        return new OutboxEvent(null, "BOOKING_CANCELLED", booking.code(), booking.cancelledAt(), null);
    }
}
