package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** Airports that Meltemi flies to, with their place on the map and the time zone that their local times use. */
public enum Airport {
    ATH("Athens", "Europe/Athens", 37.9364, 23.9445),
    SKG("Thessaloniki", "Europe/Athens", 40.5197, 22.9709),
    HER("Heraklion", "Europe/Athens", 35.3397, 25.1803),
    CHQ("Chania", "Europe/Athens", 35.5317, 24.1497),
    RHO("Rhodes", "Europe/Athens", 36.4054, 28.0862),
    JTR("Santorini", "Europe/Athens", 36.3992, 25.4793),
    LCA("Larnaca", "Asia/Nicosia", 34.8751, 33.6249),
    FCO("Rome", "Europe/Rome", 41.8003, 12.2389),
    LHR("London", "Europe/London", 51.4700, -0.4543);

    private final String city;
    private final ZoneId zone;
    private final double latitude;
    private final double longitude;

    Airport(String city, String zone, double latitude, double longitude) {
        this.city = city;
        this.zone = ZoneId.of(zone);
        this.latitude = latitude;
        this.longitude = longitude;
    }

    public String city() {
        return city;
    }

    public double latitude() {
        return latitude;
    }

    public double longitude() {
        return longitude;
    }

    public ZoneId zone() {
        return zone;
    }

    /** False for the hour that disappears when the clocks go forward in spring. */
    public boolean hasLocalTime(LocalDateTime time) {
        return !zone.getRules().getValidOffsets(time).isEmpty();
    }
}
