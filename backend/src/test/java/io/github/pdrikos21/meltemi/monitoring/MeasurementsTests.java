package io.github.pdrikos21.meltemi.monitoring;

import static org.assertj.core.api.Assertions.assertThat;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;

import org.junit.jupiter.api.Test;

import io.github.pdrikos21.meltemi.config.SimulatedSpace;

class MeasurementsTests {

    @Test
    void thePassengersOfASimulationDoNotCount() throws Exception {
        SimpleMeterRegistry registry = new SimpleMeterRegistry();
        Measurements measurements = new Measurements(registry);
        measurements.ticketsSold(3);
        SimulatedSpace.inside(() -> {
            measurements.ticketsSold(1_000);
            return null;
        });

        assertThat(registry.get("meltemi.tickets").tag("result", "sold").counter().count()).isEqualTo(3);
        assertThat(registry.get("meltemi.tickets").tag("result", "cancelled").counter().count()).isZero();
    }
}
