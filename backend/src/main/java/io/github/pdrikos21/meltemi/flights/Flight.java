package io.github.pdrikos21.meltemi.flights;

import java.time.Duration;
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
 * @param priceCents  price of a usual seat in euro cents, because whole numbers never lose a cent to rounding
 * @param archivedAt  when an administrator removed it from the timetable, otherwise null
 * @param gate        set when an administrator moved the flight to another gate, otherwise null
 * @param delayMinutes set when an administrator decided the delay, otherwise null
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
        Instant archivedAt,
        String gate,
        Integer delayMinutes) {

    private static final Duration SALE_ENDS = Duration.ofMinutes(45);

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
                Aircraft.forFlightOf(durationMinutes).seats(), null, null, null);
    }

    /**
     * Flights that leave after this moment can still be bought.
     *
     * <p>The sale ends before the boarding begins, so whoever buys the last seat can still check in and find the
     * gate. It goes by the timetable, because nobody should buy a ticket only because the flight is late.
     */
    public static Instant onSaleAfter(Instant worldNow) {
        return worldNow.plus(SALE_ENDS);
    }

    /** What this seat costs in total. Everybody who needs the price of a seat asks here. */
    public long priceCentsOf(String seat) {
        return priceCents + extraCents(seat);
    }

    /** What this seat costs on top of the usual price, because it has more legroom. */
    public long extraCents(String seat) {
        return Aircraft.forFlightOf(durationMinutes).extraCents(seat);
    }

    /** The price of the cheapest free seat, or the usual price when there is none. */
    long lowestPriceCents(Instant now) {
        return seats.stream().filter(seat -> seat.isFree(now)).mapToLong(seat -> priceCentsOf(seat.number())).min()
                .orElse(priceCents);
    }
}
