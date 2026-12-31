package io.github.pdrikos21.meltemi.flights;

import java.util.Arrays;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AirportController {

    record AirportView(String code, String city, Airport.Area area, double latitude, double longitude,
            String timeZone) {
    }

    @GetMapping("/api/v1/airports")
    List<AirportView> airports() {
        return Arrays.stream(Airport.values()).map(airport -> new AirportView(airport.name(), airport.city(),
                airport.area(), airport.latitude(), airport.longitude(), airport.zone().getId())).toList();
    }
}
