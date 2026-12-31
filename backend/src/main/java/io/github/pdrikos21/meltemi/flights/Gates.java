package io.github.pdrikos21.meltemi.flights;

import java.util.Arrays;

import io.github.pdrikos21.meltemi.flights.Airport.Area;

/** Knows the gate that a flight leaves from while no administrator has moved it. */
final class Gates {

    private Gates() {
    }

    /**
     * At the hub every city has a gate of its own, so two flights of the timetable never wait at the same door.
     * Flights inside Europe leave from pier B and the long ones from pier A, as in Athens.
     */
    static String usual(Airport origin, Airport destination) {
        if (origin != FlightSetup.HUB) {
            // A city has one flight a day to the hub, so any gate of its airport is free for it
            return String.valueOf(1 + (origin.ordinal() * 7 + destination.ordinal()) % 12);
        }
        boolean near = isNear(destination);
        long citiesBefore = Arrays.stream(Airport.values()).limit(destination.ordinal())
                .filter(city -> city != origin && isNear(city) == near).count();
        return (near ? "B" : "A") + (citiesBefore + 1);
    }

    private static boolean isNear(Airport airport) {
        return airport.area() == Area.GREECE || airport.area() == Area.EUROPE;
    }
}
