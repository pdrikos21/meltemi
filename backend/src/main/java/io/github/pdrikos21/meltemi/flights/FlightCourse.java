package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;
import java.util.Map;

/**
 * A flight with the moments when its stages begin.
 *
 * <p>With these a map can move the aircraft by itself, so nobody has to send its place every second.
 *
 * @param starts in the time of the airline, without the first stage, because nobody knows when that began
 */
record FlightCourse(FlightStatus flight, Map<Stage, Instant> starts) {

    static FlightCourse of(FlightPlan plan, Instant now) {
        return new FlightCourse(FlightStatus.of(plan, now), plan.startsAt(now));
    }
}
