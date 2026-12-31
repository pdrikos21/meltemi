package io.github.pdrikos21.meltemi.simulation;

import java.util.List;
import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.accounts.AttemptLimiter;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Cabin;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Check;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Event;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Speed;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.State;
import io.github.pdrikos21.meltemi.web.ApiException;

/**
 * Everybody may start a simulation, because it is a demonstration. It exists only when the demo is on.
 *
 * <p>The scenarios are fixed and only one of them runs at a time, so a visitor cannot use it to overload the server.
 */
@RestController
@RequestMapping("/api/v1/simulation")
class SimulationController {

    /** In a quarter of an hour. A simulation needs no account and keeps every processor busy for some seconds */
    static final int STARTS_PER_ADDRESS = 20;

    private final SimulationService simulations;
    private final AttemptLimiter limiter;
    private final boolean enabled;

    SimulationController(SimulationService simulations, AttemptLimiter limiter,
            @Value("${meltemi.simulation.enabled}") boolean enabled) {
        this.simulations = simulations;
        this.limiter = limiter;
        this.enabled = enabled;
    }

    record StartRequest(@NotNull Scenario scenario) {
    }

    record SimulationView(String runId, Scenario scenario, State state, long elapsedMs, int travellers,
            List<Cabin> cabins, Map<String, Long> counts, List<Event> events, Speed speed, List<Check> checks) {

        static SimulationView of(SimulationRun run) {
            return new SimulationView(run.runId(), run.scenario(), run.state(), run.elapsedMs(), run.travellers(),
                    run.cabins(), run.counts(), run.events(), run.speed(), run.checks());
        }
    }

    /** The one that runs, or the last one. Nothing when nobody has started any. */
    @GetMapping
    ResponseEntity<SimulationView> latest() {
        checkEnabled();
        return simulations.latest().map(run -> ResponseEntity.ok(SimulationView.of(run)))
                .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    SimulationView start(@Valid @RequestBody StartRequest body, HttpServletRequest request) {
        checkEnabled();
        limiter.countFromAddress("simulation", STARTS_PER_ADDRESS, request);
        return SimulationView.of(simulations.start(body.scenario()));
    }

    private void checkEnabled() {
        if (!enabled) {
            throw new ApiException(HttpStatus.NOT_FOUND, "SIMULATION_OFF");
        }
    }
}
