package io.github.pdrikos21.meltemi.flights;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.web.ApiException;

/** Finds flights for passengers. */
@RestController
class SearchController {

    private final FlightSummaries flights;
    private final Clock clock;

    SearchController(FlightSummaries flights, Clock clock) {
        this.flights = flights;
        this.clock = clock;
    }

    /** @param date day of departure as the clocks at the origin show it */
    @GetMapping("/api/v1/flights")
    List<SearchResult> search(@RequestParam("from") Airport from, @RequestParam("to") Airport to,
            @RequestParam("date") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        if (from == to) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "to");
        }
        // The day starts and ends at local midnight, which is a different moment for every time zone
        Instant dayStart = date.atStartOfDay(from.zone()).toInstant();
        Instant nextDayStart = date.plusDays(1).atStartOfDay(from.zone()).toInstant();
        return flights.find(Criteria.where("origin").is(from).and("destination").is(to)
                .and("departureAt").gt(clock.instant()).gte(dayStart).lt(nextDayStart)
                .and("archivedAt").is(null)
                // At least one seat is free
                .and("seats.state").is(SeatState.AVAILABLE))
                .stream().map(SearchResult::of).toList();
    }
}
