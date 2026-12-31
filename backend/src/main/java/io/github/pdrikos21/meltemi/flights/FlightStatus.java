package io.github.pdrikos21.meltemi.flights;

import java.time.Instant;
import java.time.LocalDateTime;

/**
 * Where a flight is right now.
 *
 * @param departure         local time at the origin, as the timetable says
 * @param expectedDeparture the same with the delay that is known by now
 * @param arrival           local time at the destination, as the timetable says
 * @param gate              null until the airport announces it, two hours before the departure
 */
record FlightStatus(String code, Airport origin, Airport destination, Stage stage, LocalDateTime departure,
        LocalDateTime expectedDeparture, LocalDateTime arrival, LocalDateTime expectedArrival, int delayMinutes,
        String gate) {

    static FlightStatus of(FlightPlan plan, Instant now) {
        LocalTimes planned = LocalTimes.of(plan.origin(), plan.destination(), plan.departureAt(),
                plan.durationMinutes());
        LocalTimes expected = LocalTimes.of(plan.origin(), plan.destination(), plan.expectedDeparture(now),
                plan.durationMinutes());
        return new FlightStatus(plan.code(), plan.origin(), plan.destination(), plan.stageAt(now),
                planned.departure(), expected.departure(), planned.arrival(), expected.arrival(), plan.delayAt(now),
                plan.gateAt(now));
    }
}
