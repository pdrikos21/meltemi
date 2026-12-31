package io.github.pdrikos21.meltemi.notifications;

import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import io.github.pdrikos21.meltemi.bookings.BookingNews;
import io.github.pdrikos21.meltemi.flights.Airport;

/**
 * Something that a passenger should know.
 *
 * <p>The id is the id of the event. So the database itself refuses a second notification about the same event, whoever
 * delivers it and however often.
 */
@Document("notifications")
record Notification(@Id String id, String userId, BookingNews.Type type, String bookingCode, Airport destination,
        String seat, long priceCents, Instant createdAt, boolean read) {

    static Notification about(BookingNews news) {
        return new Notification(news.eventId(), news.userId(), news.type(), news.bookingCode(), news.destination(),
                news.seat(), news.priceCents(), news.happenedAt(), false);
    }
}
