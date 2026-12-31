package io.github.pdrikos21.meltemi.flights;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.time.Instant;
import java.time.LocalDateTime;

import org.junit.jupiter.api.Test;

/** Rules of a new flight. These need no database. */
class FlightTests {

    private static final LocalDateTime AUGUST_MORNING = LocalDateTime.of(2027, 8, 13, 10, 0);

    @Test
    void codeUsesTheCityInitialsAndTheLocalDeparture() {
        Flight flight = Flight.schedule(Airport.ATH, Airport.SKG, AUGUST_MORNING, 55, 6_900);

        assertThat(flight.code()).isEqualTo("AT27081310");
    }

    @Test
    void departureIsStoredAsTheExactMoment() {
        // Athens is three hours ahead of UTC in summer and two in winter
        Flight summer = Flight.schedule(Airport.ATH, Airport.SKG, AUGUST_MORNING, 55, 6_900);
        Flight winter = Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.of(2027, 1, 13, 10, 0), 55, 6_900);

        assertThat(summer.departureAt()).isEqualTo(Instant.parse("2027-08-13T07:00:00Z"));
        assertThat(winter.departureAt()).isEqualTo(Instant.parse("2027-01-13T08:00:00Z"));
    }

    @Test
    void startsWith220DifferentAvailableSeats() {
        Flight flight = Flight.schedule(Airport.ATH, Airport.SKG, AUGUST_MORNING, 55, 6_900);

        assertThat(flight.seats()).hasSize(220);
        assertThat(flight.seats()).extracting(Seat::number).doesNotHaveDuplicates().contains("1A", "12A", "37F");
        assertThat(flight.seats()).extracting(Seat::state).containsOnly(SeatState.AVAILABLE);
    }

    @Test
    void aLongFlightGetsTheLargeAircraft() {
        assertThat(Flight.schedule(Airport.ATH, Airport.KEF, AUGUST_MORNING, 360, 6_900).seats()).hasSize(220);

        Flight flight = Flight.schedule(Airport.ATH, Airport.SYD, AUGUST_MORNING, 1_090, 70_900);

        assertThat(flight.seats()).hasSize(300);
        assertThat(flight.seats()).extracting(Seat::number).doesNotHaveDuplicates()
                .contains("1A", "20E", "38K").doesNotContain("1B", "1F", "38E");
    }

    @Test
    void aSeatBehindAnExitCostsMoreForItsLegroom() {
        Flight small = Flight.schedule(Airport.ATH, Airport.SKG, AUGUST_MORNING, 55, 6_900);
        Flight large = Flight.schedule(Airport.ATH, Airport.SYD, AUGUST_MORNING, 1_090, 70_900);

        assertThat(small.priceCentsOf("14A")).isEqualTo(8_700);
        assertThat(small.priceCentsOf("26F")).isEqualTo(8_700);
        assertThat(small.priceCentsOf("13F")).isEqualTo(6_900);
        assertThat(large.priceCentsOf("13K")).isEqualTo(75_400);
        assertThat(large.priceCentsOf("14K")).isEqualTo(70_900);
        // The seats of the rule and the seats of the cabin are the same
        assertThat(small.seats()).filteredOn(seat -> small.extraCents(seat.number()) > 0).hasSize(12);
        assertThat(large.seats()).filteredOn(seat -> large.extraCents(seat.number()) > 0).hasSize(16);
    }

    @Test
    void refusesATimeThatTheClocksSkip() {
        // On 26 March 2028 the clocks in Athens jump from 03:00 to 04:00
        assertThatIllegalArgumentException().isThrownBy(() -> Flight.schedule(Airport.ATH, Airport.SKG,
                LocalDateTime.of(2028, 3, 26, 3, 30), 55, 6_900));
    }

    @Test
    void refusesInvalidValues() {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> Flight.schedule(Airport.ATH, Airport.ATH, AUGUST_MORNING, 55, 6_900));
        assertThatIllegalArgumentException()
                .isThrownBy(() -> Flight.schedule(Airport.ATH, Airport.SKG, AUGUST_MORNING, 0, 6_900));
        assertThatIllegalArgumentException()
                .isThrownBy(() -> Flight.schedule(Airport.ATH, Airport.SKG, AUGUST_MORNING, 55, 0));
    }
}
