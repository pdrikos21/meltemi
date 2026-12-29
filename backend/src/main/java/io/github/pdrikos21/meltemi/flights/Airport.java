package io.github.pdrikos21.meltemi.flights;

import java.time.ZoneId;

/** Airports that Meltemi flies to, with the time zone that their local times use. */
public enum Airport {
    ATH("Athens", "Europe/Athens"),
    SKG("Thessaloniki", "Europe/Athens"),
    HER("Heraklion", "Europe/Athens"),
    RHO("Rhodes", "Europe/Athens"),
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
}
