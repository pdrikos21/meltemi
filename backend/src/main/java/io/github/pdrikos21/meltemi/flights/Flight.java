package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A scheduled flight together with all of its seats.
 *
 * <p>The seats live inside the flight, so one update can check and change both at once.
 *
 * @param departureAt exact moment of departure; the origin airport gives the time zone for the local time
 * @param priceCents  price in euro cents, because whole numbers never lose a cent to rounding
 * @param archivedAt  when an administrator removed it from the timetable, otherwise null
 */
@Document("flights")
public record Flight(
        @Id String id,
        String code,
        Airport origin,
        Airport destination,
        Instant departureAt,
        int durationMinutes,
        long priceCents,
        List<Seat> seats,
        Instant archivedAt) {

    /** Creates a new flight with every seat available. The duration decides which aircraft flies it. */
    public static Flight schedule(Airport origin, Airport destination, LocalDateTime localDeparture,
            int durationMinutes, long priceCents) {
        if (origin == destination) {
            throw new IllegalArgumentException("Origin and destination must be different");
        }
        if (!origin.hasLocalTime(localDeparture)) {
            throw new IllegalArgumentException("The clocks skip this departure time");
        }
        if (durationMinutes <= 0) {
            throw new IllegalArgumentException("Duration must be positive");
        }
        if (priceCents <= 0) {
            throw new IllegalArgumentException("Price must be positive");
        }
        return new Flight(null, FlightCode.of(origin, destination, localDeparture), origin, destination,
                localDeparture.atZone(origin.zone()).toInstant(), durationMinutes, priceCents,
                Aircraft.forFlightOf(durationMinutes).seats(), null);
    }
}
