package io.github.pdrikos21.meltemi.bookings;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** Answers whoever scans the QR code of a ticket. It needs no account, because the token is the proof. */
@RestController
class BoardingController {

    private final BookingRepository bookings;
    private final WorldClock world;

    BoardingController(BookingRepository bookings, WorldClock world) {
        this.bookings = bookings;
        this.world = world;
    }

    @GetMapping("/api/v1/boarding/{token}")
    BoardingCheck check(@PathVariable("token") String token) {
        return bookings.findByBoardingToken(token)
                .map(booking -> BoardingCheck.of(booking, world.now()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_UNKNOWN"));
    }
}
