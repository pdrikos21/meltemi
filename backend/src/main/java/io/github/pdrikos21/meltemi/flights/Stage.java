package io.github.pdrikos21.meltemi.flights;

/** What a flight is doing, in the order that every flight goes through. */
public enum Stage {
    SCHEDULED,
    CHECK_IN_OPEN,
    BOARDING,
    GATE_CLOSED,
    PUSHBACK,
    TAXIING,
    TAKEOFF,
    CLIMBING,
    CRUISING,
    DESCENDING,
    LANDED,
    ARRIVED,
    COMPLETED;

    /** True from the moment when the wheels leave the ground until they touch it again. */
    boolean isInTheAir() {
        return compareTo(TAKEOFF) >= 0 && compareTo(LANDED) < 0;
    }
}
