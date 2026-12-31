package io.github.pdrikos21.meltemi.inventory;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.flights.SeatState;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** What payments and bookings may do with a hold. */
@Service
public class HeldSeats {

    /** Ten flights with four seats each. It only stops requests that no person would send. */
    public static final int MOST_AT_ONCE = 40;

    private final HoldRequestRepository requests;
    private final FlightRepository flights;
    private final SeatStore seats;
    private final Clock clock;
    private final WorldClock world;

    HeldSeats(HoldRequestRepository requests, FlightRepository flights, SeatStore seats, Clock clock,
            WorldClock world) {
        this.requests = requests;
        this.flights = flights;
        this.seats = seats;
        this.clock = clock;
        this.world = world;
    }

    /**
     * Finds holds that have not ended, in the order of their ids.
     *
     * @return empty when even one of them is missing, because people pay for all of their seats or for none
     */
    public Optional<List<HeldSeat>> findAll(String userId, List<String> holdIds) {
        // An id that comes twice counts once, so the numbers differ and the answer is empty
        List<HeldSeat> held = holdIds.stream().distinct().map(holdId -> find(userId, holdId))
                .flatMap(Optional::stream).toList();
        return held.size() == holdIds.size() ? Optional.of(held) : Optional.empty();
    }

    /** Another person's hold looks the same as one that does not exist. */
    private Optional<HeldSeat> find(String userId, String holdId) {
        Instant now = clock.instant();
        return requests.findById(holdId)
                .filter(request -> request.userId().equals(userId))
                .flatMap(request -> flights.findByCode(request.flightCode())
                        .filter(flight -> isHeld(flight, holdId, now))
                        .map(flight -> new HeldSeat(holdId, userId, flight, request.seat(), request.expiresAt())));
    }

    /**
     * Sells the seat to its holder. Call it inside a transaction.
     *
     * @return false when the hold has ended or the seat is already sold
     */
    public boolean book(HeldSeat held) {
        return seats.book(held, clock.instant(), Flight.onSaleAfter(world.now()));
    }

    /**
     * Makes a sold seat available again. Call it inside a transaction.
     *
     * @return false when this hold does not own the seat any more
     */
    public boolean takeBack(String flightCode, String seat, String holdId) {
        return seats.free(flightCode, seat, holdId, SeatState.BOOKED);
    }

    private static boolean isHeld(Flight flight, String holdId, Instant now) {
        // A sold seat keeps its hold id but has no end time
        return flight.seats().stream()
                .anyMatch(seat -> holdId.equals(seat.holdId()) && seat.expiresAt() != null && !seat.isFree(now));
    }
}
