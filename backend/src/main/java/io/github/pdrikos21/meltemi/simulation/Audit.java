package io.github.pdrikos21.meltemi.simulation;

import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import io.github.pdrikos21.meltemi.bookings.Booking;
import io.github.pdrikos21.meltemi.bookings.BookingStatus;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.Seat;
import io.github.pdrikos21.meltemi.flights.SeatState;
import io.github.pdrikos21.meltemi.payments.Payment;
import io.github.pdrikos21.meltemi.payments.PaymentStatus;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Check;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Count;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Rule;

/** Reads the database after a simulation and says whether Meltemi kept its promises. It trusts no counter. */
class Audit {

    /** Seats that were sold before the simulation began */
    static final String SOLD_BEFORE = "h_before";

    private static final Set<PaymentStatus> CHARGED = EnumSet.of(PaymentStatus.CAPTURED, PaymentStatus.REFUNDED);

    private final List<Flight> flights;
    private final List<Booking> bookings;
    private final List<Payment> payments;

    Audit(List<Flight> flights, List<Booking> bookings, List<Payment> payments) {
        this.flights = flights;
        this.bookings = bookings;
        this.payments = payments;
    }

    List<Check> checks(Scenario scenario, Experiment experiment) {
        return List.of(
                new Check(Rule.NO_SEAT_TWICE, noSeatTwice()),
                new Check(Rule.SEATS_MATCH_TICKETS, seatsMatchTickets()),
                new Check(Rule.EVERYBODY_ANSWERED, everybodyAnswered(scenario, experiment)),
                new Check(Rule.NOBODY_PAID_TWICE, nobodyPaidTwice()),
                new Check(Rule.MONEY_MATCHES, moneyMatches()),
                new Check(Rule.SAME_ANSWER_TWICE, experiment.gaveTheSameAnswerTwice()));
    }

    private List<Booking> tickets() {
        return bookings.stream().filter(booking -> booking.status() == BookingStatus.CONFIRMED).toList();
    }

    private static String place(String flight, String seat) {
        return flight + " " + seat;
    }

    private boolean noSeatTwice() {
        List<Booking> tickets = tickets();
        return tickets.stream().map(ticket -> place(ticket.flightCode(), ticket.seat())).distinct().count()
                == tickets.size();
    }

    /** Every sold seat has its ticket, every ticket has its seat, and nothing is still held. */
    private boolean seatsMatchTickets() {
        Set<String> taken = new HashSet<>();
        for (Flight flight : flights) {
            for (Seat seat : flight.seats()) {
                if (seat.state() == SeatState.HELD) {
                    return false;
                }
                if (seat.state() == SeatState.BOOKED && !SOLD_BEFORE.equals(seat.holdId())) {
                    taken.add(place(flight.code(), seat.number()) + " " + seat.holdId());
                }
            }
        }
        return taken.equals(tickets().stream()
                .map(ticket -> place(ticket.flightCode(), ticket.seat()) + " " + ticket.holdId())
                .collect(Collectors.toSet()));
    }

    /** Whoever has no ticket heard that the flight is full, and only when it really was. */
    private boolean everybodyAnswered(Scenario scenario, Experiment experiment) {
        long buyers = bookings.stream().map(Booking::userId).distinct().count();
        long without = scenario.travellers() - buyers;
        if (scenario == Scenario.ONE_SEAT) {
            return without == 0 && experiment.count(Count.TOLD_SOLD_OUT) == 1;
        }
        long seats = flights.stream().mapToLong(flight -> flight.seats().size()).sum();
        return without == experiment.count(Count.TOLD_SOLD_OUT) && (without == 0 || buyers == seats);
    }

    /** One charge for each ticket, also when the bank answered late or the traveller asked again. */
    private boolean nobodyPaidTwice() {
        Set<String> charged = payments.stream().filter(payment -> CHARGED.contains(payment.status()))
                .map(Payment::id).collect(Collectors.toSet());
        return charged.size() == bookings.size()
                && charged.equals(bookings.stream().map(Booking::paymentId).collect(Collectors.toSet()));
    }

    /** What the bank has, after the refunds, is the price of the tickets that are still valid. */
    private boolean moneyMatches() {
        long kept = payments.stream().filter(payment -> CHARGED.contains(payment.status()))
                .mapToLong(payment -> payment.amountCents() - payment.refundedCents()).sum();
        return kept == tickets().stream().mapToLong(Booking::priceCents).sum();
    }
}
