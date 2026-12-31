package io.github.pdrikos21.meltemi.flights;

import java.time.Duration;
import java.time.Instant;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * What the people who run a flight need from it: its times and its gate, without its seats.
 *
 * <p>Nothing is saved while a flight moves on. Its stage follows from the timetable, the delay and the time of the
 * airline. So it is right after a restart, and two instances cannot disagree about it.
 *
 * @param gate         set when an administrator moved the flight, otherwise null
 * @param delayMinutes set when an administrator decided the delay, otherwise null
 */
record FlightPlan(String code, Airport origin, Airport destination, Instant departureAt, int durationMinutes,
        String gate, Integer delayMinutes) {

    /** What MongoDB has to send of a flight. The seats are most of it, and nobody needs them here. */
    static final String[] FIELDS = {
        "code", "origin", "destination", "departureAt", "durationMinutes", "gate", "delayMinutes" };

    static final Duration CHECK_IN_OPENS = Duration.ofHours(24);
    /** The reasons for a delay show themselves some hours before the departure, not days. */
    static final Duration DELAY_KNOWN = Duration.ofHours(3);
    static final Duration GATE_KNOWN = Duration.ofHours(2);
    static final Duration BOARDING = Duration.ofMinutes(40);
    static final Duration GATE_CLOSES = Duration.ofMinutes(15);

    private static final Duration PUSHBACK = Duration.ofMinutes(4);
    private static final Duration TAXI_OUT = Duration.ofMinutes(10);
    private static final Duration TAKEOFF = Duration.ofMinutes(1);
    private static final Duration CLIMB = Duration.ofMinutes(20);
    private static final Duration DESCENT = Duration.ofMinutes(25);
    private static final Duration TAXI_IN = Duration.ofMinutes(5);
    private static final Duration COMPLETED = Duration.ofMinutes(30);

    static FlightPlan of(Flight flight) {
        return new FlightPlan(flight.code(), flight.origin(), flight.destination(), flight.departureAt(),
                flight.durationMinutes(), flight.gate(), flight.delayMinutes());
    }

    /** The delay in minutes, as far as anybody can know it at this moment. */
    int delayAt(Instant now) {
        if (delayMinutes != null) {
            // An administrator announced it, so everybody knows at once
            return delayMinutes;
        }
        return now.isBefore(departureAt.minus(DELAY_KNOWN)) ? 0 : Punctuality.usualDelay(code);
    }

    /** When the aircraft leaves its gate. The timetable counts a flight from here to the gate of the other airport. */
    Instant expectedDeparture(Instant now) {
        return departureAt.plus(Duration.ofMinutes(delayAt(now)));
    }

    Instant expectedArrival(Instant now) {
        return expectedDeparture(now).plus(Duration.ofMinutes(durationMinutes));
    }

    /** Null until the airport announces the gate. */
    String gateAt(Instant now) {
        if (now.isBefore(expectedDeparture(now).minus(GATE_KNOWN))) {
            return null;
        }
        return gate != null ? gate : Gates.usual(origin, destination);
    }

    Stage stageAt(Instant now) {
        List<Instant> starts = starts(now);
        Stage[] stages = Stage.values();
        for (int last = stages.length - 1; last > 0; last--) {
            if (!now.isBefore(starts.get(last - 1))) {
                return stages[last];
            }
        }
        return Stage.SCHEDULED;
    }

    /** When each stage begins. The first one has no beginning that anybody knows. */
    Map<Stage, Instant> startsAt(Instant now) {
        List<Instant> starts = starts(now);
        Map<Stage, Instant> byStage = new EnumMap<>(Stage.class);
        for (int i = 0; i < starts.size(); i++) {
            byStage.put(Stage.values()[i + 1], starts.get(i));
        }
        return byStage;
    }

    /** When each stage after the first one begins, in the order of the stages. */
    private List<Instant> starts(Instant now) {
        Duration whole = Duration.ofMinutes(durationMinutes);
        Instant out = expectedDeparture(now);
        Instant in = out.plus(whole);
        // A very short hop cannot spend all of its time on the ground, so every part is also a share of the whole
        Instant takeoff = out.plus(shorter(TAXI_OUT, whole.dividedBy(5)));
        Instant landing = in.minus(shorter(TAXI_IN, whole.dividedBy(10)));
        Duration air = Duration.between(takeoff, landing);
        return List.of(
                // Passengers plan with the timetable, so a delay does not move the check-in
                departureAt.minus(CHECK_IN_OPENS),
                out.minus(BOARDING),
                out.minus(GATE_CLOSES),
                out,
                out.plus(shorter(PUSHBACK, whole.dividedBy(12))),
                takeoff,
                takeoff.plus(shorter(TAKEOFF, air.dividedBy(20))),
                takeoff.plus(shorter(CLIMB, air.dividedBy(3))),
                landing.minus(shorter(DESCENT, air.dividedBy(3))),
                landing,
                in,
                in.plus(COMPLETED));
    }

    private static Duration shorter(Duration first, Duration second) {
        return first.compareTo(second) < 0 ? first : second;
    }
}
