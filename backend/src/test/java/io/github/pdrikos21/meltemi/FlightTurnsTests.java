package io.github.pdrikos21.meltemi;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.IntStream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;

import io.github.pdrikos21.meltemi.config.FlightTurns;

@Timeout(value = 30, unit = TimeUnit.SECONDS, threadMode = Timeout.ThreadMode.SEPARATE_THREAD)
class FlightTurnsTests {

    private final FlightTurns turns = new FlightTurns();

    @Test
    void aFlightChangesOneByOne() throws Exception {
        AtomicInteger inside = new AtomicInteger();
        List<Callable<Integer>> changes = IntStream.range(0, 40).<Callable<Integer>>mapToObj(i -> () ->
                turns.inTurn(List.of("AT40081310"), () -> {
                    int together = inside.incrementAndGet();
                    Thread.yield();
                    inside.decrementAndGet();
                    return together;
                })).toList();

        assertThat(Together.allAtOnce(changes)).containsOnly(1);
    }

    @Test
    void twoFlightsDoNotWaitForEachOther() throws Exception {
        // Both have to be inside at the same moment, otherwise nobody gets past the barrier
        CyclicBarrier both = new CyclicBarrier(2);
        List<String> flights = List.of("AT40081310", "AL40081308");
        List<Callable<String>> changes = flights.stream().<Callable<String>>map(code -> () ->
                turns.inTurn(List.of(code), () -> {
                    try {
                        both.await(10, TimeUnit.SECONDS);
                        return code;
                    } catch (Exception e) {
                        throw new IllegalStateException(e);
                    }
                })).toList();

        assertThat(Together.allAtOnce(changes)).isEqualTo(flights);
    }

    @Test
    void tripsWithTheSameFlightsInAnotherOrderNeverBlock() throws Exception {
        List<String> there = List.of("AT40081310", "TA40081312");
        List<Callable<Integer>> trips = IntStream.range(0, 400).<Callable<Integer>>mapToObj(i -> () ->
                // The seat asks for its flight again, inside of the turn that the trip already has
                turns.inTurn(i % 2 == 0 ? there : there.reversed(), () -> turns.inTurn(List.of("TA40081312"), () -> i)))
                .toList();

        assertThat(Together.allAtOnce(trips)).hasSize(400);
    }
}
