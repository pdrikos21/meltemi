package io.github.pdrikos21.meltemi.flights;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;

/** Where a flight is follows from numbers alone, so these tests need no database. */
class FlightPlanTests {

    /** 10:00 in Athens */
    private static final Instant DEPARTURE = Instant.parse("2040-08-13T07:00:00Z");

    @Test
    void aFlightPassesEveryStageInOrder() {
        for (int duration : List.of(20, 55, 240, 1_090)) {
            FlightPlan plan = plan("AT40081310", duration, null, 25);
            List<Stage> seen = new ArrayList<>();
            Instant end = DEPARTURE.plus(Duration.ofMinutes(duration + 90));
            for (Instant now = DEPARTURE.minus(Duration.ofDays(2)); now.isBefore(end); now = now.plusSeconds(10)) {
                Stage stage = plan.stageAt(now);
                if (seen.isEmpty() || seen.getLast() != stage) {
                    seen.add(stage);
                }
            }
            assertThat(seen).as("a flight of %s minutes", duration).containsExactly(Stage.values());
        }
    }

    @Test
    void theStagesOfAShortFlightBeginAtTheseMinutes() {
        FlightPlan plan = plan("AT40081310", 55, null, 0);

        assertThat(stageAfter(plan, -24 * 60 - 1)).isEqualTo(Stage.SCHEDULED);
        assertThat(stageAfter(plan, -24 * 60)).isEqualTo(Stage.CHECK_IN_OPEN);
        assertThat(stageAfter(plan, -41)).isEqualTo(Stage.CHECK_IN_OPEN);
        assertThat(stageAfter(plan, -40)).isEqualTo(Stage.BOARDING);
        assertThat(stageAfter(plan, -15)).isEqualTo(Stage.GATE_CLOSED);
        assertThat(stageAfter(plan, 0)).isEqualTo(Stage.PUSHBACK);
        assertThat(stageAfter(plan, 4)).isEqualTo(Stage.TAXIING);
        assertThat(stageAfter(plan, 10)).isEqualTo(Stage.TAKEOFF);
        assertThat(stageAfter(plan, 11)).isEqualTo(Stage.CLIMBING);
        assertThat(stageAfter(plan, 30)).isEqualTo(Stage.CRUISING);
        assertThat(stageAfter(plan, 45)).isEqualTo(Stage.DESCENDING);
        assertThat(stageAfter(plan, 50)).isEqualTo(Stage.LANDED);
        assertThat(stageAfter(plan, 55)).isEqualTo(Stage.ARRIVED);
        assertThat(stageAfter(plan, 85)).isEqualTo(Stage.COMPLETED);
    }

    @Test
    void aDelayMovesTheFlightButNotTheCheckIn() {
        FlightPlan late = plan("AT40081310", 55, null, 60);

        assertThat(stageAfter(late, -24 * 60)).isEqualTo(Stage.CHECK_IN_OPEN);
        assertThat(stageAfter(late, -40)).isEqualTo(Stage.CHECK_IN_OPEN);
        assertThat(stageAfter(late, 20)).isEqualTo(Stage.BOARDING);
        assertThat(stageAfter(late, 60)).isEqualTo(Stage.PUSHBACK);
        assertThat(late.expectedArrival(DEPARTURE)).isEqualTo(DEPARTURE.plus(Duration.ofMinutes(115)));
    }

    @Test
    void aUsualDelayIsKnownThreeHoursBeforeAndADecisionAtOnce() {
        String code = lateCodes().getFirst();
        int delay = Punctuality.usualDelay(code);
        Instant known = DEPARTURE.minus(Duration.ofHours(3));

        FlightPlan plan = plan(code, 55, null, null);
        assertThat(plan.delayAt(known.minusSeconds(1))).isZero();
        assertThat(plan.delayAt(known)).isEqualTo(delay);
        assertThat(plan.expectedDeparture(DEPARTURE)).isEqualTo(DEPARTURE.plus(Duration.ofMinutes(delay)));

        // An administrator can also decide that a flight is on time
        assertThat(plan(code, 55, null, 0).delayAt(DEPARTURE)).isZero();
        assertThat(plan(code, 55, null, 90).delayAt(DEPARTURE.minus(Duration.ofDays(10)))).isEqualTo(90);
    }

    @Test
    void aboutOneFlightInSixIsLateAndAlwaysTheSame() {
        List<String> late = lateCodes();

        assertThat(late.size()).isBetween(1_400, 1_950);
        assertThat(late).allSatisfy(code ->
                assertThat(Punctuality.usualDelay(code)).isBetween(10, 75).matches(delay -> delay % 5 == 0));
        assertThat(lateCodes()).isEqualTo(late);
    }

    @Test
    void theGateIsAnnouncedTwoHoursBeforeTheFlightLeaves() {
        Instant announced = DEPARTURE.minus(Duration.ofHours(2));

        assertThat(plan("AT40081310", 55, null, 0).gateAt(announced.minusSeconds(1))).isNull();
        assertThat(plan("AT40081310", 55, null, 0).gateAt(announced)).isEqualTo("B1");
        assertThat(plan("AT40081310", 55, "A7", 0).gateAt(announced)).isEqualTo("A7");
        // A flight that leaves an hour later is announced an hour later
        assertThat(plan("AT40081310", 55, "A7", 60).gateAt(announced)).isNull();
    }

    @Test
    void everyCityHasAGateOfItsOwnAtTheHub() {
        List<Airport> cities = Arrays.stream(Airport.values()).filter(city -> city != Airport.ATH).toList();

        assertThat(cities.stream().map(city -> Gates.usual(Airport.ATH, city))).doesNotHaveDuplicates()
                .allMatch(gate -> gate.matches("[AB][1-9][0-9]?"));
        assertThat(Gates.usual(Airport.ATH, Airport.LHR)).startsWith("B");
        assertThat(Gates.usual(Airport.ATH, Airport.JFK)).startsWith("A");
        assertThat(cities.stream().map(city -> Gates.usual(city, Airport.ATH)))
                .allMatch(gate -> gate.matches("[1-9]|1[0-2]"));
    }

    /** Ten thousand codes that look like the real ones, and of these the ones that are late. */
    private static List<String> lateCodes() {
        return IntStream.range(0, 10_000).mapToObj("AT4008%04d"::formatted)
                .filter(code -> Punctuality.usualDelay(code) > 0).toList();
    }

    private static Stage stageAfter(FlightPlan plan, int minutes) {
        return plan.stageAt(DEPARTURE.plus(Duration.ofMinutes(minutes)));
    }

    private static FlightPlan plan(String code, int durationMinutes, String gate, Integer delayMinutes) {
        return new FlightPlan(code, Airport.ATH, Airport.SKG, DEPARTURE, durationMinutes, gate, delayMinutes);
    }
}
