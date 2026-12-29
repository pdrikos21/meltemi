package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Builds the public code of a flight: the first letter of each city and the local departure as YYMMDDHH.
 *
 * <p>Minutes are not part of the code, so two flights can end up with the same one.
 * The unique index on the flights collection rejects the second.
 */
final class FlightCode {

    private static final DateTimeFormatter DEPARTURE = DateTimeFormatter.ofPattern("uuMMddHH", Locale.ROOT);

    private FlightCode() {
    }

    static String of(Airport origin, Airport destination, LocalDateTime localDeparture) {
        return "" + origin.city().charAt(0) + destination.city().charAt(0) + DEPARTURE.format(localDeparture);
    }
}
