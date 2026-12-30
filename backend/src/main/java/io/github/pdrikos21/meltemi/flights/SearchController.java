package io.github.pdrikos21.meltemi.flights;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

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

    /** Enough for a calendar month, and small enough for one quick read. */
    private static final int MAX_DAYS = 31;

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
        return withFreeSeats(from, to, date, 1).stream().map(SearchResult::of).toList();
    }

    /** The lowest price of each day, with one entry for every day that was asked. */
    @GetMapping("/api/v1/flights/days")
    List<DayPrice> days(@RequestParam("from") Airport from, @RequestParam("to") Airport to,
            @RequestParam("start") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate start,
            @RequestParam("days") int days) {
        if (days < 1 || days > MAX_DAYS) {
            throw invalid("days");
        }
        Map<LocalDate, Long> lowest = withFreeSeats(from, to, start, days).stream().collect(Collectors.toMap(
                flight -> LocalDate.ofInstant(flight.departureAt(), from.zone()), FlightSummary::priceCents, Math::min));
        return start.datesUntil(start.plusDays(days)).map(day -> new DayPrice(day, lowest.get(day))).toList();
    }

    /** Where a passenger can go from one airport in the coming weeks, the cheapest city first. */
    @GetMapping("/api/v1/destinations")
    Collection<Destination> destinations(@RequestParam("from") Airport from) {
        Instant now = clock.instant();
        Map<Airport, Destination> cheapest = new LinkedHashMap<>();
        flights.find(Criteria.where("origin").is(from).and("departureAt").gt(now).lt(now.plus(MAX_DAYS, ChronoUnit.DAYS))
                .and("archivedAt").is(null))
                .stream().filter(flight -> flight.availableSeats() > 0)
                // The next departure comes first, so among equal prices the earliest flight wins
                .sorted(Comparator.comparingLong(FlightSummary::priceCents))
                .forEach(flight -> cheapest.putIfAbsent(flight.destination(), Destination.of(flight)));
        return cheapest.values();
    }

    /** The search and its days both come from here, so a day never shows a price that its search does not have. */
    private List<FlightSummary> withFreeSeats(Airport from, Airport to, LocalDate start, int days) {
        if (from == to) {
            throw invalid("to");
        }
        // A day starts and ends at local midnight, which is a different moment for every time zone
        Instant firstMoment = start.atStartOfDay(from.zone()).toInstant();
        Instant end = start.plusDays(days).atStartOfDay(from.zone()).toInstant();
        return flights.find(Criteria.where("origin").is(from).and("destination").is(to)
                .and("departureAt").gt(clock.instant()).gte(firstMoment).lt(end)
                .and("archivedAt").is(null))
                .stream().filter(flight -> flight.availableSeats() > 0).toList();
    }

    private static ApiException invalid(String field) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", field);
    }
}
