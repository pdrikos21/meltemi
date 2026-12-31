package io.github.pdrikos21.meltemi.flights;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Where the flights are, for everybody. Only administrators reach /admin, see SecurityConfig. */
@RestController
class OperationsController {

    private final Operations operations;

    OperationsController(Operations operations) {
        this.operations = operations;
    }

    @GetMapping("/api/v1/flights/{code}/status")
    FlightCourse status(@PathVariable("code") String code) {
        return operations.course(code);
    }

    @GetMapping("/api/v1/flights/airborne")
    List<FlightCourse> airborne() {
        return operations.airborne();
    }

    @GetMapping("/api/v1/airports/{airport}/departures")
    List<FlightStatus> departures(@PathVariable("airport") Airport airport) {
        return operations.departures(airport);
    }

    @GetMapping("/api/v1/airports/{airport}/arrivals")
    List<FlightStatus> arrivals(@PathVariable("airport") Airport airport) {
        return operations.arrivals(airport);
    }

    @PutMapping("/api/v1/admin/flights/{code}/operations")
    FlightStatus change(@PathVariable("code") String code, @Valid @RequestBody OperationsRequest body) {
        return operations.change(code, body);
    }
}
