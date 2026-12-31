package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;

import io.github.pdrikos21.meltemi.flights.Airport;

/**
 * What the rest of the system hears about a booking.
 *
 * <p>It can arrive twice, so whoever listens has to remember the event. It has no name and no passport, because
 * messages are copied and kept in more places than the database.
 *
 * @param eventId the same in every copy of the same news
 */
public record BookingNews(String eventId, Type type, String bookingCode, String userId, Airport destination,
        String seat, long priceCents, Instant happenedAt) {

    /** Where the news are sent. Whoever wants to hear them connects a queue of its own. */
    public static final String EXCHANGE = "meltemi.bookings";

    public enum Type {
        BOOKING_CONFIRMED, BOOKING_CANCELLED
    }
}
