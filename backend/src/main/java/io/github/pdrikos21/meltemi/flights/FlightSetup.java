package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import com.mongodb.ErrorCategory;
import com.mongodb.MongoBulkWriteException;
import com.mongodb.client.model.InsertManyOptions;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.config.DatabaseSetup;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** Prepares the flights collection and, when the demo is on, keeps the next two weeks full of flights. */
@Component
class FlightSetup implements ApplicationRunner, DatabaseSetup {

    private static final Logger log = LoggerFactory.getLogger(FlightSetup.class);

    private static final int DEMO_DAYS = 14;

    /**
     * One flight from Athens and one back on every day.
     *
     * <p>The code of a flight has only the first letter of each city and the hour. So two routes such as Paris and
     * Prague must leave in different hours, and FlightSetupTests checks that they do.
     *
     * @param out  local time in Athens
     * @param back local time in the other city
     */
    private record Route(Airport city, String out, String back, int durationMinutes, long priceCents) {
    }

    static final Airport HUB = Airport.ATH;
    /** The way back is a little cheaper. */
    private static final long BACK_DISCOUNT_CENTS = 400;

    private static final List<Route> NETWORK = List.of(
            new Route(Airport.SKG, "10:00", "12:00", 55, 6_900),
            new Route(Airport.HER, "14:00", "16:00", 50, 5_900),
            new Route(Airport.CHQ, "15:00", "17:00", 50, 5_700),
            new Route(Airport.RHO, "09:00", "11:00", 60, 7_900),
            new Route(Airport.JTR, "11:00", "13:00", 45, 6_400),
            new Route(Airport.JMK, "17:55", "20:55", 45, 3_900),
            new Route(Airport.CFU, "09:15", "11:30", 65, 5_900),
            new Route(Airport.KGS, "12:40", "15:55", 60, 4_900),
            new Route(Airport.ZTH, "06:55", "09:15", 55, 4_900),
            new Route(Airport.LCA, "06:45", "09:45", 110, 7_900),
            new Route(Airport.FCO, "12:00", "14:20", 120, 8_900),
            new Route(Airport.MXP, "13:45", "18:45", 155, 10_900),
            new Route(Airport.VCE, "12:55", "15:30", 135, 9_900),
            new Route(Airport.LHR, "08:00", "11:05", 240, 14_900),
            new Route(Airport.DUB, "11:10", "15:40", 245, 16_900),
            new Route(Airport.CDG, "11:25", "15:35", 200, 12_900),
            new Route(Airport.BCN, "14:40", "17:50", 185, 11_900),
            new Route(Airport.MAD, "10:00", "14:00", 225, 13_900),
            new Route(Airport.LIS, "17:50", "20:30", 245, 16_900),
            new Route(Airport.AMS, "06:35", "11:50", 205, 12_900),
            new Route(Airport.BER, "13:10", "16:15", 175, 11_900),
            new Route(Airport.MUC, "19:10", "21:35", 155, 10_900),
            new Route(Airport.ZRH, "12:00", "15:45", 165, 10_900),
            new Route(Airport.VIE, "19:20", "19:30", 135, 9_900),
            new Route(Airport.PRG, "14:00", "17:05", 160, 10_900),
            new Route(Airport.BUD, "06:15", "08:55", 125, 8_900),
            new Route(Airport.CPH, "18:50", "22:25", 205, 12_900),
            new Route(Airport.ARN, "13:45", "17:05", 230, 14_900),
            new Route(Airport.OSL, "17:00", "21:15", 225, 14_900),
            new Route(Airport.KEF, "14:05", "10:55", 340, 21_900),
            new Route(Airport.IST, "06:00", "09:20", 80, 5_900),
            new Route(Airport.SOF, "16:15", "18:35", 75, 5_900),
            new Route(Airport.BEG, "11:45", "14:05", 100, 7_900),
            new Route(Airport.DBV, "14:20", "16:10", 90, 6_900),
            new Route(Airport.CAI, "08:15", "12:50", 120, 8_900),
            new Route(Airport.RAK, "14:50", "17:10", 255, 16_900),
            new Route(Airport.NBO, "09:40", "08:35", 370, 23_900),
            new Route(Airport.CPT, "10:00", "21:30", 590, 38_900),
            new Route(Airport.MRU, "22:05", "23:50", 545, 35_900),
            new Route(Airport.AMM, "17:10", "21:30", 135, 9_900),
            new Route(Airport.DXB, "15:05", "22:10", 275, 17_900),
            new Route(Airport.DOH, "08:45", "14:25", 250, 16_900),
            new Route(Airport.DEL, "06:55", "07:20", 400, 25_900),
            new Route(Airport.MLE, "21:25", "19:00", 465, 30_900),
            new Route(Airport.BKK, "17:05", "09:35", 580, 38_900),
            new Route(Airport.SIN, "20:00", "12:40", 660, 43_900),
            new Route(Airport.DPS, "20:35", "07:10", 775, 50_900),
            new Route(Airport.HKG, "15:55", "06:05", 620, 40_900),
            new Route(Airport.PEK, "22:55", "12:00", 560, 36_900),
            new Route(Airport.ICN, "15:20", "08:10", 620, 40_900),
            new Route(Airport.HND, "23:35", "14:30", 690, 45_900),
            new Route(Airport.JFK, "20:15", "16:10", 580, 38_900),
            new Route(Airport.YYZ, "11:10", "15:25", 595, 39_900),
            new Route(Airport.MIA, "16:15", "15:00", 685, 44_900),
            new Route(Airport.SFO, "17:15", "15:20", 790, 51_900),
            new Route(Airport.LAX, "13:30", "14:55", 800, 52_900),
            new Route(Airport.MEX, "11:15", "16:40", 815, 53_900),
            new Route(Airport.HAV, "17:05", "21:45", 710, 46_900),
            new Route(Airport.LIM, "15:30", "13:20", 850, 55_900),
            new Route(Airport.GIG, "15:40", "17:25", 705, 46_900),
            new Route(Airport.EZE, "12:15", "13:25", 845, 54_900),
            new Route(Airport.SYD, "12:15", "14:45", 1090, 70_900),
            new Route(Airport.MEL, "18:50", "22:15", 1065, 69_900));

    private final MongoTemplate mongo;
    private final WorldClock world;
    private final SharedTimetable timetable;
    private final boolean demoEnabled;

    /** The day of the airline that already has its two weeks of flights */
    private volatile LocalDate filledOn;

    FlightSetup(MongoTemplate mongo, WorldClock world, SharedTimetable timetable,
            @Value("${meltemi.demo.enabled}") boolean demoEnabled) {
        this.mongo = mongo;
        this.world = world;
        this.timetable = timetable;
        this.demoEnabled = demoEnabled;
    }

    @Override
    public void run(ApplicationArguments args) {
        createIndexes();
        if (demoEnabled) {
            filledOn = today();
            int created = createDemoFlights();
            log.info("Demo timetable is ready, {} new flights", created);
        }
    }

    @Override
    public void createIndexes() {
        mongo.indexOps(Flight.class)
                .createIndex(new Index().on("code", Sort.Direction.ASC).unique().named("code_unique"));
        // Matches the search screen: one route, ordered by departure
        mongo.indexOps(Flight.class).createIndex(new Index()
                .on("origin", Sort.Direction.ASC)
                .on("destination", Sort.Direction.ASC)
                .on("departureAt", Sort.Direction.ASC)
                .named("route_departure"));
        // Matches the board of arrivals: everything that flies to one airport, ordered by departure
        mongo.indexOps(Flight.class).createIndex(new Index()
                .on("destination", Sort.Direction.ASC)
                .on("departureAt", Sort.Direction.ASC)
                .named("destination_departure"));
        // Matches the live map: everything that left in the last hours
        mongo.indexOps(Flight.class).createIndex(new Index()
                .on("departureAt", Sort.Direction.ASC)
                .named("departure"));
    }

    /**
     * Every new day of the airline needs its flights, and fast time brings a day in 24 minutes.
     *
     * <p>Each instance does this by itself. They ask for the same flights, and the unique code keeps one of each.
     */
    @Scheduled(initialDelayString = "PT20S", fixedDelayString = "PT20S")
    void keepTimetableFull() {
        LocalDate today = today();
        if (demoEnabled && !today.equals(filledOn)) {
            int created = createDemoFlights();
            filledOn = today;
            log.info("A new day of the airline, {} new flights", created);
        }
    }

    private LocalDate today() {
        return LocalDate.ofInstant(world.now(), HUB.zone());
    }

    /** Adds only the flights that are missing, so it is safe to run on every start. */
    int createDemoFlights() {
        Set<String> known = new HashSet<>(mongo.findDistinct(
                Query.query(Criteria.where("departureAt").gt(world.now())), "code", Flight.class, String.class));
        List<Flight> missing = new ArrayList<>();
        for (Route route : NETWORK) {
            missing.addAll(twoWeeks(HUB, route.city(), route.out(), route, route.priceCents()));
            missing.addAll(twoWeeks(route.city(), HUB, route.back(), route, route.priceCents() - BACK_DISCOUNT_CENTS));
        }
        missing.removeIf(flight -> known.contains(flight.code()));
        if (missing.isEmpty()) {
            return 0;
        }
        int created = insert(missing);
        timetable.changed(missing.stream().map(FlightPlan::of).toList());
        return created;
    }

    private List<Flight> twoWeeks(Airport origin, Airport destination, String time, Route route, long price) {
        LocalDate tomorrow = LocalDate.ofInstant(world.now(), origin.zone()).plusDays(1);
        return tomorrow.datesUntil(tomorrow.plusDays(DEMO_DAYS))
                .map(day -> Flight.schedule(origin, destination, day.atTime(LocalTime.parse(time)),
                        route.durationMinutes(), priceOn(day, price)))
                .toList();
    }

    /** People pay more around the weekend, so a flexible passenger can save something. Always whole euros. */
    private static long priceOn(LocalDate day, long usual) {
        int percent = switch (day.getDayOfWeek()) {
            case FRIDAY, SUNDAY -> 120;
            case TUESDAY, WEDNESDAY -> 90;
            default -> 100;
        };
        return Math.round(usual * percent / 10_000.0) * 100;
    }

    /**
     * Sends all flights together, because MongoDB waits for the disk after every single write.
     *
     * @return how many were really new
     */
    private int insert(List<Flight> missing) {
        List<Document> documents = missing.stream().map(flight -> {
            Document document = new Document();
            mongo.getConverter().write(flight, document);
            return document;
        }).toList();
        return mongo.execute(Flight.class, collection -> {
            try {
                // Without an order, one flight that exists does not stop the others
                collection.insertMany(documents, new InsertManyOptions().ordered(false));
                return documents.size();
            } catch (MongoBulkWriteException e) {
                // Another instance started at the same time and added some of them first
                if (e.getWriteErrors().stream().allMatch(error -> error.getCategory() == ErrorCategory.DUPLICATE_KEY)) {
                    return e.getWriteResult().getInsertedCount();
                }
                throw e;
            }
        });
    }
}
