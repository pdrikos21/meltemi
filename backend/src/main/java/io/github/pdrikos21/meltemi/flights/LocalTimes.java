package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;
import java.time.LocalDateTime;

/** When a flight leaves and lands, as the clocks of the two airports show it. */
record LocalTimes(LocalDateTime departure, LocalDateTime arrival) {

    static LocalTimes of(Airport origin, Airport destination, Instant departureAt, int durationMinutes) {
        return new LocalTimes(LocalDateTime.ofInstant(departureAt, origin.zone()),
                LocalDateTime.ofInstant(departureAt.plusSeconds(durationMinutes * 60L), destination.zone()));
    }
}
