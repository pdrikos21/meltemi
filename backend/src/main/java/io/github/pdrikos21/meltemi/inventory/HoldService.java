package io.github.pdrikos21.meltemi.inventory;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.flights.Seat;
import io.github.pdrikos21.meltemi.flights.SeatState;
import io.github.pdrikos21.meltemi.monitoring.Measurements;
import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** Keeps a seat for ten minutes while its passenger pays. */
@Service
public class HoldService {

    static final Duration HOLD_TIME = Duration.ofMinutes(10);
    static final int MAX_HOLDS = 4;

    private static final Duration REMEMBER_REQUESTS = Duration.ofDays(1);

    private final SeatStore seats;
    private final HoldRequestRepository requests;
    private final FlightRepository flights;
    private final MongoTemplate mongo;
    private final Clock clock;
    private final WorldClock world;
    private final Measurements measurements;

    HoldService(SeatStore seats, HoldRequestRepository requests, FlightRepository flights, MongoTemplate mongo,
            Clock clock, WorldClock world, Measurements measurements) {
        this.seats = seats;
        this.requests = requests;
        this.flights = flights;
        this.mongo = mongo;
        this.clock = clock;
        this.world = world;
        this.measurements = measurements;
    }

    /** @param key stays the same when the web app repeats a request whose answer was lost */
    public Hold hold(String userId, String key, String flightCode, String seat) {
        // MongoDB keeps milliseconds, and the first answer must be equal to the repeated one
        Instant now = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        HoldRequest request = remember(new HoldRequest("h_" + UUID.randomUUID(), userId + "|" + key, userId,
                flightCode, seat, now.plus(HOLD_TIME), false, now.plus(REMEMBER_REQUESTS)));
        if (!request.flightCode().equals(flightCode) || !request.seat().equals(seat)) {
            throw new ApiException(HttpStatus.CONFLICT, "IDEMPOTENCY_KEY_REUSED");
        }
        if (!request.completed() && request.expiresAt().isAfter(now)) {
            takeSeat(request, now);
        }
        return new Hold(request.holdId(), request.seat(), request.expiresAt());
    }

    /** The seats wait in the database, so they are the same on every device of the passenger. */
    MyHolds holdsOf(String userId) {
        Instant now = clock.instant();
        Query query = Query.query(Criteria.where("seats").elemMatch(Criteria.where("holderId").is(userId)
                .and("state").is(SeatState.HELD).and("expiresAt").gt(now))
                .and("departureAt").gt(Flight.onSaleAfter(world.now()))).with(Sort.by("departureAt", "code"));
        return new MyHolds(now, mongo.find(query, Flight.class).stream()
                .map(flight -> SeatMap.of(flight, userId, now))
                .map(map -> new MyHolds.HeldFlight(map.flight(), map.myHolds())).toList());
    }

    /** Does nothing when the hold has ended or belongs to somebody else, and does not tell which one it was. */
    void release(String userId, String holdId) {
        requests.findById(holdId)
                .filter(request -> request.userId().equals(userId))
                .ifPresent(seats::release);
    }

    /**
     * Only tidies up. Every other operation already treats a hold that has ended as a free seat.
     *
     * <p>Time alone changes nothing in the database, so this is also how the viewers of a flight hear about the seat.
     */
    @Scheduled(fixedDelayString = "PT5S")
    void freeEndedHolds() {
        seats.freeEndedHolds(clock.instant());
    }

    private HoldRequest remember(HoldRequest request) {
        try {
            return requests.insert(request);
        } catch (DuplicateKeyException e) {
            // The same key again: go on with the request that was written first
            return requests.findByRequestKey(request.requestKey())
                    .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "SEAT_UNAVAILABLE", "seat"));
        }
    }

    private void takeSeat(HoldRequest request, Instant now) {
        if (seats.hold(request, now, Flight.onSaleAfter(world.now()), MAX_HOLDS)) {
            measurements.seatHeld();
        } else {
            Flight flight = flights.findByCode(request.flightCode()).orElse(null);
            if (!isKeptBy(request, flight)) {
                // Forget the request, so the same key can succeed later
                requests.deleteById(request.holdId());
                ApiException reason = reason(request, flight, now, Flight.onSaleAfter(world.now()));
                if (reason.getMessage().equals("SEAT_UNAVAILABLE")) {
                    measurements.seatWasTaken();
                }
                throw reason;
            }
        }
        mongo.updateFirst(Query.query(Criteria.where("holdId").is(request.holdId())),
                new Update().set("completed", true), HoldRequest.class);
    }

    /** True when an earlier attempt with the same key took the seat, but its answer never arrived. */
    private static boolean isKeptBy(HoldRequest request, Flight flight) {
        return flight != null && flight.seats().stream().anyMatch(seat -> request.holdId().equals(seat.holdId()));
    }

    private static ApiException reason(HoldRequest request, Flight flight, Instant now, Instant leavesAfter) {
        if (flight == null || flight.archivedAt() != null || !flight.departureAt().isAfter(leavesAfter)) {
            return new ApiException(HttpStatus.NOT_FOUND, "FLIGHT_NOT_FOUND");
        }
        Seat seat = flight.seats().stream()
                .filter(candidate -> candidate.number().equals(request.seat())).findFirst().orElse(null);
        if (seat == null) {
            return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "seat");
        }
        long mine = flight.seats().stream()
                .filter(other -> !other.isFree(now) && other.expiresAt() != null)
                .filter(other -> request.userId().equals(other.holderId())).count();
        return seat.isFree(now) && mine >= MAX_HOLDS
                ? new ApiException(HttpStatus.CONFLICT, "TOO_MANY_HOLDS")
                : new ApiException(HttpStatus.CONFLICT, "SEAT_UNAVAILABLE", "seat");
    }
}
