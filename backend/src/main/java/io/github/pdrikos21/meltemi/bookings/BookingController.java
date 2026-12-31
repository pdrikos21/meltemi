package io.github.pdrikos21.meltemi.bookings;

import java.util.List;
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
import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.web.IdempotencyKey;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** The bookings of the signed-in passenger. */
@RestController
@RequestMapping("/api/v1/bookings")
class BookingController {

    private final BookingService bookings;
    private final BookingHistory history;
    private final WorldClock world;

    BookingController(BookingService bookings, BookingHistory history, WorldClock world) {
        this.bookings = bookings;
        this.history = history;
        this.world = world;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    List<BookingView> confirm(@AuthenticationPrincipal SignedInUser user,
            @RequestHeader(name = IdempotencyKey.HEADER, defaultValue = "") String key,
            @Valid @RequestBody BookingRequest body) {
        return bookings.confirm(user.id(), IdempotencyKey.check(key), body).stream().map(this::view).toList();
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
        return history.find(user.id(), destination, oldestFirst).stream().map(this::view).toList();
    }

    @GetMapping("/extremes")
    Extremes extremes(@AuthenticationPrincipal SignedInUser user) {
        return new Extremes(viewOrNull(history.mostExpensive(user.id())), viewOrNull(history.cheapest(user.id())));
    }

    /** The tickets that were bought together, cancelled ones included. */
    @GetMapping("/trips/{tripCode}")
    List<BookingView> trip(@PathVariable("tripCode") String tripCode, @AuthenticationPrincipal SignedInUser user) {
        return bookings.trip(user.id(), tripCode).stream().map(this::view).toList();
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

    private BookingView view(Booking booking) {
        return BookingView.of(booking, world.now());
    }

    private BookingView viewOrNull(Optional<Booking> booking) {
        return booking.map(this::view).orElse(null);
    }
}
