package io.github.pdrikos21.meltemi.flights;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.stereotype.Component;

/** Prepares the flights collection and, when the demo is on, keeps the next two weeks full of flights. */
@Component
class FlightSetup implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(FlightSetup.class);

    private static final int DEMO_DAYS = 14;

    /** A flight that leaves every day at the same local time. */
    private record DailyFlight(Airport origin, Airport destination, LocalTime departure, int durationMinutes,
            long priceCents) {
    }

    private static final List<DailyFlight> TIMETABLE = List.of(
            new DailyFlight(Airport.ATH, Airport.LHR, LocalTime.of(8, 0), 240, 14_900),
            new DailyFlight(Airport.ATH, Airport.RHO, LocalTime.of(9, 0), 60, 7_900),
            new DailyFlight(Airport.ATH, Airport.SKG, LocalTime.of(10, 0), 55, 6_900),
            new DailyFlight(Airport.ATH, Airport.JTR, LocalTime.of(11, 0), 45, 6_400),
            new DailyFlight(Airport.RHO, Airport.ATH, LocalTime.of(11, 0), 60, 7_500),
            new DailyFlight(Airport.SKG, Airport.ATH, LocalTime.of(12, 0), 55, 6_500),
            new DailyFlight(Airport.JTR, Airport.ATH, LocalTime.of(13, 0), 45, 6_000),
            new DailyFlight(Airport.ATH, Airport.HER, LocalTime.of(14, 0), 50, 5_900),
            new DailyFlight(Airport.ATH, Airport.CHQ, LocalTime.of(15, 0), 50, 5_700),
            new DailyFlight(Airport.HER, Airport.ATH, LocalTime.of(16, 0), 50, 5_500),
            new DailyFlight(Airport.CHQ, Airport.ATH, LocalTime.of(17, 0), 50, 5_300));

    private final MongoTemplate mongo;
    private final FlightRepository flights;
    private final Clock clock;
    private final boolean demoEnabled;

    FlightSetup(MongoTemplate mongo, FlightRepository flights, Clock clock,
            @Value("${meltemi.demo.enabled}") boolean demoEnabled) {
        this.mongo = mongo;
        this.flights = flights;
        this.clock = clock;
        this.demoEnabled = demoEnabled;
    }

    @Override
    public void run(ApplicationArguments args) {
        mongo.indexOps(Flight.class)
                .createIndex(new Index().on("code", Sort.Direction.ASC).unique().named("code_unique"));
        // Matches the search screen: one route, ordered by departure
        mongo.indexOps(Flight.class).createIndex(new Index()
                .on("origin", Sort.Direction.ASC)
                .on("destination", Sort.Direction.ASC)
                .on("departureAt", Sort.Direction.ASC)
                .named("route_departure"));
        if (demoEnabled) {
            int created = createDemoFlights();
            log.info("Demo timetable is ready, {} new flights", created);
        }
    }

    /** Adds only the flights that are missing, so it is safe to run on every start. */
    int createDemoFlights() {
        int created = 0;
        for (DailyFlight daily : TIMETABLE) {
            LocalDate tomorrow = LocalDate.ofInstant(clock.instant(), daily.origin().zone()).plusDays(1);
            for (int day = 0; day < DEMO_DAYS; day++) {
                Flight flight = Flight.schedule(daily.origin(), daily.destination(),
                        tomorrow.plusDays(day).atTime(daily.departure()), daily.durationMinutes(), daily.priceCents());
                if (insertIfMissing(flight)) {
                    created++;
                }
            }
        }
        return created;
    }

    private boolean insertIfMissing(Flight flight) {
        if (flights.existsByCode(flight.code())) {
            return false;
        }
        try {
            flights.insert(flight);
            return true;
        } catch (DuplicateKeyException e) {
            // Another instance started at the same time and added it first
            return false;
        }
    }
}
