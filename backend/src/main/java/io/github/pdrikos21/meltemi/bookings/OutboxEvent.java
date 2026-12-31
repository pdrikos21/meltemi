package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * News for the rest of the system, saved in the same transaction as the booking that it is about.
 *
 * <p>It names only the booking. NewsPublisher sends it as BookingNews.
 *
 * @param publishedAt  when it was sent, null while it waits
 * @param claimedUntil until then one instance is sending it, and the others leave it alone
 */
@Document("outbox")
record OutboxEvent(@Id String id, BookingNews.Type type, String bookingCode, Instant createdAt, Instant publishedAt,
        Instant claimedUntil) {

    static OutboxEvent bookingConfirmed(Booking booking) {
        return new OutboxEvent(null, BookingNews.Type.BOOKING_CONFIRMED, booking.code(), booking.bookedAt(), null,
                null);
    }

    static OutboxEvent bookingCancelled(Booking booking) {
        return new OutboxEvent(null, BookingNews.Type.BOOKING_CANCELLED, booking.code(), booking.cancelledAt(), null,
                null);
    }
}
