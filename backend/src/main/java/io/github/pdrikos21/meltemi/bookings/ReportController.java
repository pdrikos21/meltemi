package io.github.pdrikos21.meltemi.bookings;

import java.util.EnumMap;
import java.util.Map;

import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.aggregation.Aggregation;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.flights.SeatTotals;

/** The numbers of the whole airline. Only administrators reach /admin, see SecurityConfig. */
@RestController
class ReportController {

    private final MongoTemplate mongo;
    private final SeatTotals seats;

    ReportController(MongoTemplate mongo, SeatTotals seats) {
        this.mongo = mongo;
        this.seats = seats;
    }

    /** Some tickets and what was paid for them. */
    record Tickets(long count, long cents) {
    }

    /**
     * @param sold     every ticket since the first day, also the ones that were cancelled later
     * @param refunded the cancelled ones. Each of them gave its whole price back
     * @param upcoming how full the flights are that have not departed yet
     */
    record Report(Tickets sold, Tickets refunded, SeatTotals.Totals upcoming) {
    }

    @GetMapping("/api/v1/admin/reports")
    Report report() {
        Aggregation perStatus = Aggregation.newAggregation(
                Aggregation.group("status").count().as("count").sum("priceCents").as("cents"));
        Map<BookingStatus, Tickets> found = new EnumMap<>(BookingStatus.class);
        for (Document one : mongo.aggregate(perStatus, Booking.class, Document.class)) {
            found.put(BookingStatus.valueOf(one.getString("_id")),
                    new Tickets(one.get("count", Number.class).longValue(), one.get("cents", Number.class).longValue()));
        }
        Tickets none = new Tickets(0, 0);
        Tickets kept = found.getOrDefault(BookingStatus.CONFIRMED, none);
        Tickets refunded = found.getOrDefault(BookingStatus.CANCELLED, none);
        return new Report(new Tickets(kept.count() + refunded.count(), kept.cents() + refunded.cents()), refunded,
                seats.ofUpcomingFlights());
    }
}
