package io.github.pdrikos21.meltemi.simulation;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndReplaceOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.bookings.Booking;
import io.github.pdrikos21.meltemi.bookings.BookingService;
import io.github.pdrikos21.meltemi.config.DatabaseSetup;
import io.github.pdrikos21.meltemi.config.Databases;
import io.github.pdrikos21.meltemi.config.SimulatedSpace;
import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.flights.Seat;
import io.github.pdrikos21.meltemi.flights.SeatState;
import io.github.pdrikos21.meltemi.inventory.HoldService;
import io.github.pdrikos21.meltemi.payments.Payment;
import io.github.pdrikos21.meltemi.payments.PaymentService;
import io.github.pdrikos21.meltemi.simulation.Experiment.Meltemi;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Cabin;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.Check;
import io.github.pdrikos21.meltemi.simulation.SimulationRun.State;
import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** Runs one simulation at a time, for all the instances together, and lets everybody watch it. */
@Service
class SimulationService {

    private static final Logger log = LoggerFactory.getLogger(SimulationService.class);

    /** Where the flights of a simulation go. All of them have the same aircraft. */
    private static final List<Airport> CITIES =
            List.of(Airport.SKG, Airport.HER, Airport.RHO, Airport.CFU, Airport.JTR);
    private static final int MINUTES = 55;
    private static final long PRICE_CENTS = 6_900;
    private static final String LAST_SEAT = "14C";

    private static final long PUBLISH_EVERY_MS = 200;
    /** After so long without a sign of life, the instance that ran the simulation has stopped. */
    private static final Duration SILENCE = Duration.ofSeconds(20);

    private final MongoTemplate mongo;
    private final Databases databases;
    private final List<DatabaseSetup> setups;
    private final Meltemi meltemi;
    private final WorldClock world;
    private final Clock clock;

    SimulationService(MongoTemplate mongo, Databases databases, List<DatabaseSetup> setups, HoldService holds,
            PaymentService payments, BookingService bookings, FlightRepository flights, WorldClock world,
            Clock clock) {
        this.mongo = mongo;
        this.databases = databases;
        this.setups = setups;
        this.meltemi = new Meltemi(holds, payments, bookings, flights, clock);
        this.world = world;
        this.clock = clock;
    }

    Optional<SimulationRun> latest() {
        return Optional.ofNullable(mongo.findById(SimulationRun.LATEST, SimulationRun.class))
                .map(run -> isRunning(run) && run.aliveAt().isBefore(clock.instant().minus(SILENCE))
                        ? withState(run, State.FAILED) : run);
    }

    SimulationRun start(Scenario scenario) {
        SimulationRun run = new SimulationRun(SimulationRun.LATEST, UUID.randomUUID().toString(), scenario,
                State.PREPARING, clock.instant(), 0, scenario.travellers(), List.of(), Map.of(), List.of(), null,
                List.of());
        Criteria nobodyRuns = Criteria.where("id").is(SimulationRun.LATEST).orOperator(
                Criteria.where("state").nin(State.PREPARING, State.RUNNING),
                Criteria.where("aliveAt").lt(clock.instant().minus(SILENCE)));
        try {
            // One atomic step, so two people who press together cannot start two of them
            mongo.findAndReplace(Query.query(nobodyRuns), run, FindAndReplaceOptions.options().upsert());
        } catch (DuplicateKeyException e) {
            throw new ApiException(HttpStatus.CONFLICT, "SIMULATION_RUNNING");
        }
        Thread.ofPlatform().daemon().name("simulation").start(() -> play(run));
        return run;
    }

    private void play(SimulationRun run) {
        Scenario scenario = run.scenario();
        // With two travellers the winner always confirms twice, because the story tells about it
        try (Experiment experiment = new Experiment(meltemi, scenario == Scenario.ONE_SEAT ? 1 : 10);
                ScheduledExecutorService camera = Executors.newSingleThreadScheduledExecutor()) {
            State state = State.DONE;
            List<Check> checks = List.of();
            try {
                databases.renewSimulation(setups);
                List<String> flights = SimulatedSpace.inside(() -> schedule(scenario));
                camera.scheduleWithFixedDelay(() -> publishQuietly(run, experiment), 0, PUBLISH_EVERY_MS,
                        TimeUnit.MILLISECONDS);
                new Story(scenario, experiment, flights).tell(LAST_SEAT);
                checks = SimulatedSpace.inside(() -> new Audit(mongo.findAll(Flight.class),
                        mongo.findAll(Booking.class), mongo.findAll(Payment.class)).checks(scenario, experiment));
            } catch (Exception e) {
                log.error("The simulation {} stopped", scenario, e);
                state = State.FAILED;
            }
            // The last picture must not be replaced by an older one
            camera.shutdown();
            camera.awaitTermination(10, TimeUnit.SECONDS);
            publish(run, experiment, state, checks);
            log.info("Simulation {}: {} after {} ms, {}", scenario, state, experiment.elapsedMs(), checks);
        } catch (Exception e) {
            // The screen learns it from the missing signs of life
            log.error("The end of the simulation {} could not be saved", scenario, e);
        }
    }

    /** Flights far enough in the future, so that nothing about a departure gets in the way. */
    private List<String> schedule(Scenario scenario) {
        LocalDate day = LocalDate.ofInstant(world.now(), Airport.ATH.zone()).plusDays(30);
        List<Flight> flights = new ArrayList<>();
        for (Airport city : CITIES.subList(0, scenario.flights())) {
            Flight flight = Flight.schedule(Airport.ATH, city, day.atTime(LocalTime.of(10, 0)), MINUTES, PRICE_CENTS);
            flights.add(scenario == Scenario.ONE_SEAT ? almostFull(flight) : flight);
        }
        return mongo.insertAll(flights).stream().map(Flight::code).toList();
    }

    private static Flight almostFull(Flight flight) {
        List<Seat> seats = flight.seats().stream().map(seat -> seat.number().equals(LAST_SEAT) ? seat
                : new Seat(seat.number(), SeatState.BOOKED, Audit.SOLD_BEFORE, "somebody", null)).toList();
        return new Flight(null, flight.code(), flight.origin(), flight.destination(), flight.departureAt(),
                flight.durationMinutes(), flight.priceCents(), seats, null, null, null);
    }

    private void publishQuietly(SimulationRun run, Experiment experiment) {
        try {
            publish(run, experiment, State.RUNNING, List.of());
        } catch (Exception e) {
            // Only a picture is missing, and the next one comes soon
            log.warn("A picture of the simulation could not be saved: {}", e.toString());
        }
    }

    private void publish(SimulationRun run, Experiment experiment, State state, List<Check> checks) throws Exception {
        List<Cabin> cabins = SimulatedSpace.inside(this::cabins);
        SimulationRun picture = new SimulationRun(run.id(), run.runId(), run.scenario(), state, clock.instant(),
                experiment.elapsedMs(), run.travellers(), cabins, experiment.counts(), experiment.events(),
                experiment.speed(), checks);
        // The run id: an instance that was silent for too long must not write over the simulation of another one
        mongo.findAndReplace(Query.query(Criteria.where("id").is(run.id()).and("runId").is(run.runId())), picture);
    }

    private List<Cabin> cabins() {
        Instant now = clock.instant();
        return mongo.find(new Query().with(Sort.by("code")), Flight.class).stream().map(flight -> new Cabin(
                flight.code(), flight.destination(), flight.seats().stream().map(seat -> letter(seat, now))
                .collect(Collectors.joining()))).toList();
    }

    private static String letter(Seat seat, Instant now) {
        return seat.isFree(now) ? "F" : seat.state() == SeatState.BOOKED ? "B" : "H";
    }

    private static boolean isRunning(SimulationRun run) {
        return run.state() == State.PREPARING || run.state() == State.RUNNING;
    }

    private static SimulationRun withState(SimulationRun run, State state) {
        return new SimulationRun(run.id(), run.runId(), run.scenario(), state, run.aliveAt(), run.elapsedMs(),
                run.travellers(), run.cabins(), run.counts(), run.events(), run.speed(), run.checks());
    }
}
