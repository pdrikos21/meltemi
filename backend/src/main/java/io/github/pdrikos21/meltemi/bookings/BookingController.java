package io.github.pdrikos21.meltemi.bookings;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.accounts.SignedInUser;
import io.github.pdrikos21.meltemi.web.IdempotencyKey;

/** The bookings of the signed-in passenger. */
@RestController
@RequestMapping("/api/v1/bookings")
class BookingController {

    private final BookingService bookings;

    BookingController(BookingService bookings) {
        this.bookings = bookings;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    BookingView confirm(@AuthenticationPrincipal SignedInUser user,
            @RequestHeader(name = IdempotencyKey.HEADER, defaultValue = "") String key,
            @Valid @RequestBody BookingRequest body) {
        return BookingView.of(bookings.confirm(user.id(), IdempotencyKey.check(key), body));
    }

    @GetMapping("/{code}")
    BookingView booking(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user) {
        return BookingView.of(bookings.find(user.id(), code));
    }
}
