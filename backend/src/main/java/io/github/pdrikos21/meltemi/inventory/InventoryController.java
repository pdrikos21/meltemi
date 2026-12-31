package io.github.pdrikos21.meltemi.inventory;

import java.time.Clock;
import java.time.Instant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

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
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.web.IdempotencyKey;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** The seat map and the holds of a passenger. */
@RestController
@RequestMapping("/api/v1")
class InventoryController {

    private final HoldService holds;
    private final FlightRepository flights;
    private final Clock clock;
    private final WorldClock world;

    InventoryController(HoldService holds, FlightRepository flights, Clock clock, WorldClock world) {
        this.holds = holds;
        this.flights = flights;
        this.clock = clock;
        this.world = world;
    }

    /** The limit matters, because the request is written down before anybody looks for the seat. */
    record HoldBody(@NotNull @Size(max = 4) String seat) {
    }

    @GetMapping("/flights/{code}/seats")
    SeatMap seats(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user) {
        Instant now = clock.instant();
        Instant leavesAfter = Flight.onSaleAfter(world.now());
        return flights.findByCode(code)
                .filter(flight -> flight.archivedAt() == null && flight.departureAt().isAfter(leavesAfter))
                .map(flight -> SeatMap.of(flight, user.id(), now))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FLIGHT_NOT_FOUND"));
    }

    @PostMapping("/flights/{code}/holds")
    @ResponseStatus(HttpStatus.CREATED)
    Hold hold(@PathVariable("code") String code, @AuthenticationPrincipal SignedInUser user,
            @RequestHeader(name = IdempotencyKey.HEADER, defaultValue = "") String key,
            @Valid @RequestBody HoldBody body) {
        return holds.hold(user.id(), IdempotencyKey.check(key), code, body.seat());
    }

    @GetMapping("/holds")
    MyHolds myHolds(@AuthenticationPrincipal SignedInUser user) {
        return holds.holdsOf(user.id());
    }

    @DeleteMapping("/holds/{holdId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void release(@PathVariable("holdId") String holdId, @AuthenticationPrincipal SignedInUser user) {
        holds.release(user.id(), holdId);
    }
}
