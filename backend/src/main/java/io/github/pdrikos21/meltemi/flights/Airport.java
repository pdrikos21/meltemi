package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDateTime;
import java.time.ZoneId;

/** Airports that Meltemi flies to, with their place on the map and the time zone that their local times use. */
public enum Airport {
    ATH("Athens", Area.GREECE, "Europe/Athens", 37.9364, 23.9445),
    SKG("Thessaloniki", Area.GREECE, "Europe/Athens", 40.5197, 22.9709),
    HER("Heraklion", Area.GREECE, "Europe/Athens", 35.3397, 25.1803),
    CHQ("Chania", Area.GREECE, "Europe/Athens", 35.5317, 24.1497),
    RHO("Rhodes", Area.GREECE, "Europe/Athens", 36.4054, 28.0862),
    JTR("Santorini", Area.GREECE, "Europe/Athens", 36.3992, 25.4793),
    JMK("Mykonos", Area.GREECE, "Europe/Athens", 37.4351, 25.3481),
    CFU("Corfu", Area.GREECE, "Europe/Athens", 39.6019, 19.9117),
    KGS("Kos", Area.GREECE, "Europe/Athens", 36.7933, 27.0917),
    ZTH("Zakynthos", Area.GREECE, "Europe/Athens", 37.7509, 20.8843),
    LCA("Larnaca", Area.EUROPE, "Asia/Nicosia", 34.8751, 33.6249),
    FCO("Rome", Area.EUROPE, "Europe/Rome", 41.8003, 12.2389),
    MXP("Milan", Area.EUROPE, "Europe/Rome", 45.6306, 8.7281),
    VCE("Venice", Area.EUROPE, "Europe/Rome", 45.5053, 12.3519),
    LHR("London", Area.EUROPE, "Europe/London", 51.4700, -0.4543),
    DUB("Dublin", Area.EUROPE, "Europe/Dublin", 53.4213, -6.2701),
    CDG("Paris", Area.EUROPE, "Europe/Paris", 49.0128, 2.5500),
    BCN("Barcelona", Area.EUROPE, "Europe/Madrid", 41.2971, 2.0785),
    MAD("Madrid", Area.EUROPE, "Europe/Madrid", 40.4719, -3.5626),
    LIS("Lisbon", Area.EUROPE, "Europe/Lisbon", 38.7813, -9.1359),
    AMS("Amsterdam", Area.EUROPE, "Europe/Amsterdam", 52.3086, 4.7639),
    BER("Berlin", Area.EUROPE, "Europe/Berlin", 52.3667, 13.5033),
    MUC("Munich", Area.EUROPE, "Europe/Berlin", 48.3538, 11.7861),
    ZRH("Zurich", Area.EUROPE, "Europe/Zurich", 47.4647, 8.5492),
    VIE("Vienna", Area.EUROPE, "Europe/Vienna", 48.1103, 16.5697),
    PRG("Prague", Area.EUROPE, "Europe/Prague", 50.1008, 14.2600),
    BUD("Budapest", Area.EUROPE, "Europe/Budapest", 47.4298, 19.2611),
    CPH("Copenhagen", Area.EUROPE, "Europe/Copenhagen", 55.6179, 12.6560),
    ARN("Stockholm", Area.EUROPE, "Europe/Stockholm", 59.6519, 17.9186),
    OSL("Oslo", Area.EUROPE, "Europe/Oslo", 60.1210, 11.0502),
    KEF("Reykjavik", Area.EUROPE, "Atlantic/Reykjavik", 63.9850, -22.6056),
    IST("Istanbul", Area.EUROPE, "Europe/Istanbul", 41.2753, 28.7519),
    SOF("Sofia", Area.EUROPE, "Europe/Sofia", 42.6967, 23.4114),
    BEG("Belgrade", Area.EUROPE, "Europe/Belgrade", 44.8184, 20.3091),
    DBV("Dubrovnik", Area.EUROPE, "Europe/Zagreb", 42.5614, 18.2682),
    CAI("Cairo", Area.AFRICA, "Africa/Cairo", 30.1219, 31.4056),
    RAK("Marrakesh", Area.AFRICA, "Africa/Casablanca", 31.6069, -8.0363),
    NBO("Nairobi", Area.AFRICA, "Africa/Nairobi", -1.3192, 36.9278),
    CPT("Cape Town", Area.AFRICA, "Africa/Johannesburg", -33.9648, 18.6017),
    MRU("Mauritius", Area.AFRICA, "Indian/Mauritius", -20.4302, 57.6836),
    AMM("Amman", Area.ASIA, "Asia/Amman", 31.7226, 35.9932),
    DXB("Dubai", Area.ASIA, "Asia/Dubai", 25.2528, 55.3644),
    DOH("Doha", Area.ASIA, "Asia/Qatar", 25.2731, 51.6081),
    DEL("Delhi", Area.ASIA, "Asia/Kolkata", 28.5665, 77.1031),
    MLE("Maldives", Area.ASIA, "Indian/Maldives", 4.1918, 73.5291),
    BKK("Bangkok", Area.ASIA, "Asia/Bangkok", 13.6811, 100.7470),
    SIN("Singapore", Area.ASIA, "Asia/Singapore", 1.3502, 103.9940),
    DPS("Bali", Area.ASIA, "Asia/Makassar", -8.7482, 115.1670),
    HKG("Hong Kong", Area.ASIA, "Asia/Hong_Kong", 22.3089, 113.9150),
    PEK("Beijing", Area.ASIA, "Asia/Shanghai", 40.0801, 116.5850),
    ICN("Seoul", Area.ASIA, "Asia/Seoul", 37.4691, 126.4510),
    HND("Tokyo", Area.ASIA, "Asia/Tokyo", 35.5523, 139.7800),
    JFK("New York", Area.AMERICAS, "America/New_York", 40.6398, -73.7789),
    YYZ("Toronto", Area.AMERICAS, "America/Toronto", 43.6772, -79.6306),
    MIA("Miami", Area.AMERICAS, "America/New_York", 25.7932, -80.2906),
    SFO("San Francisco", Area.AMERICAS, "America/Los_Angeles", 37.6190, -122.3750),
    LAX("Los Angeles", Area.AMERICAS, "America/Los_Angeles", 33.9425, -118.4080),
    MEX("Mexico City", Area.AMERICAS, "America/Mexico_City", 19.4363, -99.0721),
    HAV("Havana", Area.AMERICAS, "America/Havana", 22.9892, -82.4091),
    LIM("Lima", Area.AMERICAS, "America/Lima", -12.0219, -77.1143),
    GIG("Rio de Janeiro", Area.AMERICAS, "America/Sao_Paulo", -22.8100, -43.2506),
    EZE("Buenos Aires", Area.AMERICAS, "America/Argentina/Buenos_Aires", -34.8222, -58.5358),
    SYD("Sydney", Area.OCEANIA, "Australia/Sydney", -33.9461, 151.1770),
    MEL("Melbourne", Area.OCEANIA, "Australia/Melbourne", -37.6733, 144.8430);

    /** Parts of the world, as passengers look for them. That is why Greece has its own. */
    public enum Area {
        GREECE, EUROPE, AFRICA, ASIA, AMERICAS, OCEANIA
    }

    private final String city;
    private final Area area;
    private final ZoneId zone;
    private final double latitude;
    private final double longitude;

    Airport(String city, Area area, String zone, double latitude, double longitude) {
        this.city = city;
        this.area = area;
        this.zone = ZoneId.of(zone);
        this.latitude = latitude;
        this.longitude = longitude;
    }

    public String city() {
        return city;
    }

    public Area area() {
        return area;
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
