package io.github.pdrikos21.meltemi.bookings;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.flights.Airport;

/** Reads what a passenger has booked, cancelled bookings included. */
@Service
class BookingHistory {

    private final BookingRepository bookings;

    BookingHistory(BookingRepository bookings) {
        this.bookings = bookings;
    }

    /** @param destination null for every destination */
    List<Booking> find(String userId, Airport destination, boolean oldestFirst) {
        // The id decides between two bookings of the same millisecond, so the order never changes
        Sort order = Sort.by(oldestFirst ? Sort.Direction.ASC : Sort.Direction.DESC, "bookedAt", "id");
        return destination == null
                ? bookings.findByUserId(userId, order)
                : bookings.findByUserIdAndDestination(userId, destination, order);
    }

    /** The oldest one when several have the same price. */
    Optional<Booking> mostExpensive(String userId) {
        return bookings.findFirstByUserIdOrderByPriceCentsDescBookedAtAscIdAsc(userId);
    }

    /** The oldest one when several have the same price. */
    Optional<Booking> cheapest(String userId) {
        return bookings.findFirstByUserIdOrderByPriceCentsAscBookedAtAscIdAsc(userId);
    }
}
