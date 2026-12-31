package io.github.pdrikos21.meltemi.flights;

import java.util.List;

import org.springframework.stereotype.Component;

/** How full the flights are that have not departed yet. */
@Component
public class SeatTotals {

    public record Totals(long flights, long seats, long booked, long held) {
    }

    private final TimetableService timetable;

    SeatTotals(TimetableService timetable) {
        this.timetable = timetable;
    }

    public Totals ofUpcomingFlights() {
        List<FlightSummary> upcoming = timetable.upcoming();
        long booked = upcoming.stream().mapToLong(FlightSummary::bookedSeats).sum();
        long held = upcoming.stream().mapToLong(FlightSummary::heldSeats).sum();
        long free = upcoming.stream().mapToLong(FlightSummary::availableSeats).sum();
        return new Totals(upcoming.size(), booked + held + free, booked, held);
    }
}
