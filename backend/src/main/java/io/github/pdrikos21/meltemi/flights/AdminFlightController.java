package io.github.pdrikos21.meltemi.flights;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Only administrators reach /admin, see SecurityConfig. */
@RestController
@RequestMapping("/api/v1/admin/flights")
class AdminFlightController {

    private final TimetableService timetable;

    AdminFlightController(TimetableService timetable) {
        this.timetable = timetable;
    }

    @GetMapping
    List<FlightView> upcoming() {
        return timetable.upcoming().stream().map(FlightView::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    FlightView create(@Valid @RequestBody NewFlightRequest body) {
        return FlightView.of(timetable.create(body));
    }

    @PatchMapping("/{code}/price")
    FlightView changePrice(@PathVariable("code") String code, @Valid @RequestBody PriceRequest body) {
        return FlightView.of(timetable.changePrice(code, body.priceCents()));
    }

    @DeleteMapping("/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void archive(@PathVariable("code") String code) {
        timetable.archive(code);
    }
}
