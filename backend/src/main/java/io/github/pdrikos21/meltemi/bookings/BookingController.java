package io.github.pdrikos21.meltemi.bookings;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.accounts.SignedInUser;
import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Operations;
import io.github.pdrikos21.meltemi.flights.Stage;
import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.web.IdempotencyKey;

/** The bookings of the signed-in passenger. */
@RestController
@RequestMapping("/api/v1/bookings")
class BookingController {

    private final BookingService bookings;
    private final BookingHistory history;
    private final BoardingService boarding;
    private final Operations operations;

    BookingController(BookingService bookings, BookingHistory history, BoardingService boarding,
            Operations operations) {
        this.bookings = bookings;
        this.history = history;
        this.boarding = boarding;
        this.operations = operations;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    List<BookingView> confirm(@AuthenticationPrincipal SignedInUser user,
            @RequestHeader(name = IdempotencyKey.HEADER, defaultValue = "") String key,
            @Valid @RequestBody BookingRequest body) {
        return views(bookings.confirm(user.id(), IdempotencyKey.check(key), body));
    }

    /** @param sort newest or oldest, by the moment of the booking */
    @GetMapping
    List<BookingView> bookings(@AuthenticationPrincipal SignedInUser user,
            @RequestParam(name = "destination", required = false) Airport destination,
            @RequestParam(name = "sort", defaultValue = "newest") String sort) {
        boolean oldestFirst = switch (sort) {
            case "newest" -> false;
            case "oldest" -> true;
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "sort");
        };
        return views(history.find(user.id(), destination, oldestFirst));
    }

    @GetMapping("/extremes")
    Extremes extremes(@AuthenticationPrincipal SignedInUser user) {
        return new Extremes(viewOrNull(history.mostExpensive(user.id())), viewOrNull(history.cheapest(user.id())));
    }

    /** The tickets that were bought together, cancelled ones included. */
    @GetMapping("/trips/{tripCode}")
    List<BookingView> trip(@PathVariable("tripCode") String tripCode, @AuthenticationPrincipal SignedInUser user) {
        return views(bookings.trip(user.id(), tripCode));
    }

    @GetMapping("/{code}")
    BookingView booking(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user) {
        return view(bookings.find(user.id(), code));
    }

    @PostMapping("/{code}/cancel")
    BookingView cancel(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user,
            @RequestHeader(name = IdempotencyKey.HEADER, defaultValue = "") String key) {
        return view(bookings.cancel(user.id(), IdempotencyKey.check(key), code));
    }

    @PostMapping("/{code}/check-in")
    BookingView checkIn(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user) {
        return view(boarding.checkIn(bookings.find(user.id(), code)));
    }

    /** Asks for all the flights together, because a long history has many. */
    private List<BookingView> views(List<Booking> found) {
        Map<String, Stage> stages = operations.stagesOf(found.stream().map(Booking::flightCode).toList());
        return found.stream().map(booking -> BookingView.of(booking, stages.get(booking.flightCode()))).toList();
    }

    private BookingView view(Booking booking) {
        return views(List.of(booking)).getFirst();
    }

    private BookingView viewOrNull(Optional<Booking> booking) {
        return booking.map(this::view).orElse(null);
    }
}
