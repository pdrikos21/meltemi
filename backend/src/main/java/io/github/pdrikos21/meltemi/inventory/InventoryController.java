package io.github.pdrikos21.meltemi.inventory;

import java.time.Clock;
import java.time.Instant;
import java.util.regex.Pattern;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.accounts.SignedInUser;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.web.ApiException;

/** The seat map and the holds of a passenger. */
@RestController
@RequestMapping("/api/v1")
class InventoryController {

    private static final Pattern KEY = Pattern.compile("[A-Za-z0-9_-]{8,100}");

    private final HoldService holds;
    private final FlightRepository flights;
    private final Clock clock;

    InventoryController(HoldService holds, FlightRepository flights, Clock clock) {
        this.holds = holds;
        this.flights = flights;
        this.clock = clock;
    }

    record HoldBody(@NotNull String seat) {
    }

    @GetMapping("/flights/{code}/seats")
    SeatMap seats(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user) {
        Instant now = clock.instant();
        return flights.findByCode(code)
                .filter(flight -> flight.archivedAt() == null && flight.departureAt().isAfter(now))
                .map(flight -> SeatMap.of(flight, user.id(), now))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FLIGHT_NOT_FOUND"));
    }

    @PostMapping("/flights/{code}/holds")
    @ResponseStatus(HttpStatus.CREATED)
    Hold hold(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user,
            @RequestHeader(name = "Idempotency-Key", defaultValue = "") String key, @Valid @RequestBody HoldBody body) {
        if (!KEY.matcher(key).matches()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "IDEMPOTENCY_KEY_REQUIRED");
        }
        return holds.hold(user.id(), key, code, body.seat());
    }

    @DeleteMapping("/holds/{holdId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void release(@PathVariable("holdId") String holdId, @AuthenticationPrincipal SignedInUser user) {
        holds.release(user.id(), holdId);
    }
}
