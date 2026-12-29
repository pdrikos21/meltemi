package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** Airports that Meltemi flies to, with the time zone that their local times use. */
public enum Airport {
    ATH("Athens", "Europe/Athens"),
    SKG("Thessaloniki", "Europe/Athens"),
    HER("Heraklion", "Europe/Athens"),
    CHQ("Chania", "Europe/Athens"),
    RHO("Rhodes", "Europe/Athens"),
    JTR("Santorini", "Europe/Athens"),
    LCA("Larnaca", "Asia/Nicosia"),
    FCO("Rome", "Europe/Rome"),
    LHR("London", "Europe/London");

    private final String city;
    private final ZoneId zone;

    Airport(String city, String zone) {
        this.city = city;
        this.zone = ZoneId.of(zone);
    }

    public String city() {
        return city;
    }

    public ZoneId zone() {
        return zone;
    }

    /** False for the hour that disappears when the clocks go forward in spring. */
    public boolean hasLocalTime(LocalDateTime time) {
        return !zone.getRules().getValidOffsets(time).isEmpty();
    }
}
