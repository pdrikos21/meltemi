package io.github.pdrikos21.meltemi.bookings;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The gate of a flight. Only administrators reach /admin, see SecurityConfig. */
@RestController
@RequestMapping("/api/v1/admin/flights/{flight}")
class GateController {

    private final BoardingService boarding;

    GateController(BoardingService boarding) {
        this.boarding = boarding;
    }

    @GetMapping("/passengers")
    List<ExpectedPassenger> passengers(@PathVariable("flight") String flight) {
        return boarding.passengers(flight);
    }

    /** Every ticket that exists gets an answer, also one that may not pass. That is what a gate is for. */
    @PostMapping("/boarding")
    BoardingResult board(@PathVariable("flight") String flight, @Valid @RequestBody BoardingRequest body) {
        return boarding.board(flight, body);
    }
}
