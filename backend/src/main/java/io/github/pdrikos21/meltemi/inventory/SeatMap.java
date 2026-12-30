package io.github.pdrikos21.meltemi.inventory;

import java.time.Instant;
import java.util.List;

import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.SearchResult;
import io.github.pdrikos21.meltemi.flights.Seat;
import io.github.pdrikos21.meltemi.flights.SeatState;

/**
 * The cabin of a flight, as one passenger sees it.
 *
 * @param now     time of the server, so a wrong clock on the device cannot break the countdown
 * @param myHolds seats that this passenger holds right now
 */
record SeatMap(SearchResult flight, Instant now, List<SeatView> seats, List<Hold> myHolds) {

    enum Status {
        FREE, MINE, HELD, BOOKED
    }

    record SeatView(String number, Status status) {
    }

    static SeatMap of(Flight flight, String userId, Instant now) {
        List<SeatView> seats = flight.seats().stream()
                .map(seat -> new SeatView(seat.number(), status(seat, userId, now))).toList();
        int available = (int) seats.stream().filter(seat -> seat.status() == Status.FREE).count();
        List<Hold> myHolds = flight.seats().stream()
                .filter(seat -> status(seat, userId, now) == Status.MINE)
                .map(seat -> new Hold(seat.holdId(), seat.number(), seat.expiresAt())).toList();
        return new SeatMap(SearchResult.of(flight, available), now, seats, myHolds);
    }

    /** Says that somebody else holds a seat, but never who. */
    private static Status status(Seat seat, String userId, Instant now) {
        if (seat.isFree(now)) {
            return Status.FREE;
        }
        if (seat.state() == SeatState.BOOKED) {
            return Status.BOOKED;
        }
        return userId.equals(seat.holderId()) ? Status.MINE : Status.HELD;
    }
}
