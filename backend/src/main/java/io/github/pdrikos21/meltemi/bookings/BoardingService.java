package io.github.pdrikos21.meltemi.bookings;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.bookings.BoardingResult.Result;
import io.github.pdrikos21.meltemi.flights.Operations;
import io.github.pdrikos21.meltemi.flights.Stage;
import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.world.WorldClock;

/**
 * Checks passengers in and lets them board.
 *
 * <p>Both change one booking with one update that also checks it. So a ticket passes a gate once, although two people
 * may scan two copies of it at the same moment through two instances.
 *
 * <p>The moments are in the time of the airline, because they belong to the day of the flight.
 */
@Service
class BoardingService {

    private static final FindAndModifyOptions RETURN_NEW = FindAndModifyOptions.options().returnNew(true);

    private final BookingRepository bookings;
    private final Operations operations;
    private final MongoTemplate mongo;
    private final WorldClock world;

    BoardingService(BookingRepository bookings, Operations operations, MongoTemplate mongo, WorldClock world) {
        this.bookings = bookings;
        this.operations = operations;
        this.mongo = mongo;
        this.world = world;
    }

    /** Checking in twice is the same as once, so a repeated request needs no key. */
    Booking checkIn(Booking booking) {
        if (booking.status() == BookingStatus.CANCELLED) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_CANCELLED");
        }
        if (booking.checkedInAt() != null) {
            return booking;
        }
        Stage stage = operations.stageOf(booking.flightCode());
        if (stage == Stage.SCHEDULED) {
            throw new ApiException(HttpStatus.CONFLICT, "CHECK_IN_NOT_OPEN");
        }
        if (!booking.canCheckIn(stage)) {
            throw new ApiException(HttpStatus.CONFLICT, "GATE_CLOSED");
        }
        Booking checkedIn = mongo.findAndModify(Query.query(Criteria.where("id").is(booking.id())
                .and("status").is(BookingStatus.CONFIRMED).and("checkedInAt").is(null)),
                new Update().set("checkedInAt", now()), RETURN_NEW, Booking.class);
        // Another request was faster, and this is what it left behind
        return checkedIn != null ? checkedIn : checkIn(bookings.findById(booking.id()).orElseThrow());
    }

    /** Lets the passenger of a ticket through the gate of a flight, or says why not. */
    BoardingResult board(String flightCode, BoardingRequest scan) {
        while (true) {
            Booking booking = find(scan.ticket().trim());
            Result known = resultOf(booking, flightCode, scan.scanId());
            if (known != null) {
                return BoardingResult.of(known, booking);
            }
            Booking boarded = mongo.findAndModify(Query.query(Criteria.where("id").is(booking.id())
                    .and("status").is(BookingStatus.CONFIRMED).and("boardedAt").is(null)),
                    new Update().set("boardedAt", now()).set("scanId", scan.scanId()), RETURN_NEW, Booking.class);
            if (boarded != null) {
                return BoardingResult.of(Result.BOARDED, boarded);
            }
            // Somebody used or cancelled the ticket a moment ago, so the next look says which
        }
    }

    /** Everybody who has a seat, from the front of the cabin to its end. */
    List<ExpectedPassenger> passengers(String flightCode) {
        return bookings.findByFlightCodeAndStatus(flightCode, BookingStatus.CONFIRMED).stream()
                .map(ExpectedPassenger::of)
                // 9A comes before 10A
                .sorted(Comparator.comparing((ExpectedPassenger one) -> one.seat().length())
                        .thenComparing(ExpectedPassenger::seat))
                .toList();
    }

    /** @return null when nothing speaks against the boarding */
    private Result resultOf(Booking booking, String flightCode, String scanId) {
        if (!booking.flightCode().equals(flightCode)) {
            return Result.WRONG_FLIGHT;
        }
        if (booking.status() == BookingStatus.CANCELLED) {
            return Result.CANCELLED;
        }
        if (booking.boardedAt() != null) {
            // The same scan again gets the same answer
            return scanId.equals(booking.scanId()) ? Result.BOARDED : Result.ALREADY_BOARDED;
        }
        if (booking.checkedInAt() == null) {
            return Result.NOT_CHECKED_IN;
        }
        Stage stage = operations.stageOf(flightCode);
        if (stage.compareTo(Stage.BOARDING) < 0) {
            return Result.BOARDING_NOT_OPEN;
        }
        return stage == Stage.BOARDING ? null : Result.GATE_CLOSED;
    }

    private Booking find(String ticket) {
        return bookings.findByBoardingToken(ticket).or(() -> bookings.findByCode(ticket.toUpperCase(Locale.ROOT)))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_UNKNOWN"));
    }

    /** MongoDB keeps milliseconds. */
    private Instant now() {
        return world.now().truncatedTo(ChronoUnit.MILLIS);
    }
}
