package io.github.pdrikos21.meltemi.flights;

import static io.github.pdrikos21.meltemi.Together.allAtOnce;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.dao.DuplicateKeyException;

import io.github.pdrikos21.meltemi.TestClock;
import io.github.pdrikos21.meltemi.TestcontainersConfiguration;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "meltemi.demo.enabled=true")
class FlightSetupTests {

    private static final String START = "2027-08-01T08:00:00Z";

    /** Stops the clock on 1 August 2027, so the timetable is always the same. */
    @TestConfiguration
    static class FixedTime {

        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock(START);
        }
    }

    /** Every city out and back for two weeks. Two routes with the same code would leave a flight out. */
    private static final int ALL_FLIGHTS = (Airport.values().length - 1) * 2 * 14;

    @Autowired
    private FlightSetup setup;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private TestClock clock;

    @Test
    void fillsTwoWeeksAndAddsNothingTheSecondTime() {
        // The application already ran the setup once when it started
        assertThat(flights.count()).isEqualTo(ALL_FLIGHTS);
        assertThat(setup.createDemoFlights()).isZero();
        assertThat(flights.count()).isEqualTo(ALL_FLIGHTS);
    }

    @Test
    void twoInstancesFillAnEmptyTimetableTogether() throws Exception {
        flights.deleteAll();

        List<Integer> created = allAtOnce(Collections.nCopies(2, setup::createDemoFlights));

        // Whichever was faster, every flight exists once and was counted once
        assertThat(created.getFirst() + created.getLast()).isEqualTo(ALL_FLIGHTS);
        assertThat(flights.count()).isEqualTo(ALL_FLIGHTS);
    }

    @Test
    void aNewDayBringsItsFlights() {
        setup.keepTimetableFull();
        assertThat(flights.count()).isEqualTo(ALL_FLIGHTS);

        clock.forward(Duration.ofDays(1));
        try {
            setup.keepTimetableFull();
            // One more day at the end of the two weeks, and nothing twice
            assertThat(flights.count()).isEqualTo(ALL_FLIGHTS + ALL_FLIGHTS / 14);
            assertThat(flights.findByCode("AT27081610")).isPresent();
        } finally {
            // The other tests expect the timetable of the first day
            clock.set(START);
            flights.deleteAll();
            setup.createDemoFlights();
        }
    }

    @Test
    void readsAFlightBackExactlyAsItWasSaved() {
        Flight saved = flights.findByCode("AT27080210").orElseThrow();

        assertThat(saved.origin()).isEqualTo(Airport.ATH);
        assertThat(saved.departureAt()).isEqualTo(Instant.parse("2027-08-02T07:00:00Z"));
        assertThat(saved.seats()).isEqualTo(Aircraft.SINGLE_AISLE.seats());
    }

    @Test
    void theWeekendCostsMoreThanTheMiddleOfTheWeek() {
        // The same flight on Monday, Tuesday and Friday
        assertThat(Stream.of("AT27080210", "AT27080310", "AT27080610")
                .map(code -> flights.findByCode(code).orElseThrow().priceCents()).toList())
                .containsExactly(6_900L, 6_200L, 8_300L);
    }

    @Test
    void theDatabaseRefusesASecondFlightWithTheSameCode() {
        // Same hour, different minutes: the code is the same
        Flight clash = Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.of(2027, 8, 2, 10, 45), 55, 6_900);

        assertThatThrownBy(() -> flights.insert(clash)).isInstanceOf(DuplicateKeyException.class);
    }
}
