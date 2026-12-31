package io.github.pdrikos21.meltemi.flights;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import io.github.pdrikos21.meltemi.web.ApiException;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** Says where the flights are, and lets administrators delay a flight or move it to another gate. */
@Service
public class Operations {

    static final int MAX_DELAY_MINUTES = 300;

    /** A board shows the next half day, and keeps a flight for a while after it left or arrived. */
    private static final Duration BOARD_AHEAD = Duration.ofHours(12);
    private static final Duration BOARD_BEHIND = Duration.ofMinutes(30);

    /** The timetable accepts no longer flight, see NewFlightRequest */
    private static final Duration LONGEST_FLIGHT = Duration.ofHours(24);
    private static final Duration LONGEST_DELAY = Duration.ofMinutes(MAX_DELAY_MINUTES);

    private final MongoTemplate mongo;
    private final WorldClock world;

    Operations(MongoTemplate mongo, WorldClock world) {
        this.mongo = mongo;
        this.world = world;
    }

    /** What a flight is doing now, for everybody who has to know whether something is still possible. */
    public Stage stageOf(String code) {
        return stagesOf(List.of(code)).get(code);
    }

    /** The same for many flights with one question. With a flight that nobody knows, nothing is possible any more. */
    public Map<String, Stage> stagesOf(Collection<String> codes) {
        Instant now = world.now();
        Map<String, Stage> known = plans(Criteria.where("code").in(codes)).stream()
                .collect(Collectors.toMap(FlightPlan::code, plan -> plan.stageAt(now)));
        return codes.stream().distinct().collect(Collectors.toMap(Function.identity(),
                code -> known.getOrDefault(code, Stage.COMPLETED)));
    }

    FlightCourse course(String code) {
        return FlightCourse.of(find(code), world.now());
    }

    /** Every flight that is in the air at this moment, for the map. */
    List<FlightCourse> airborne() {
        Instant now = world.now();
        Criteria candidates = Criteria.where("archivedAt").is(null)
                .and("departureAt").gt(now.minus(LONGEST_FLIGHT).minus(LONGEST_DELAY)).lt(now);
        return plans(candidates).stream().filter(plan -> plan.stageAt(now).isInTheAir())
                .sorted(Comparator.comparing((FlightPlan plan) -> plan.expectedArrival(now))
                        .thenComparing(FlightPlan::code))
                .map(plan -> FlightCourse.of(plan, now)).toList();
    }

    /** The board of departures of one airport, the earliest flight of the timetable first. */
    List<FlightStatus> departures(Airport airport) {
        Instant now = world.now();
        Instant since = now.minus(BOARD_BEHIND);
        // MongoDB knows only the timetable, so it sends every flight that a delay could still keep here
        Criteria candidates = Criteria.where("origin").is(airport).and("archivedAt").is(null)
                .and("departureAt").gt(since.minus(LONGEST_DELAY)).lt(now.plus(BOARD_AHEAD));
        return plans(candidates).stream()
                .filter(plan -> plan.expectedDeparture(now).isAfter(since))
                .sorted(Comparator.comparing(FlightPlan::departureAt).thenComparing(FlightPlan::code))
                .map(plan -> FlightStatus.of(plan, now)).toList();
    }

    /** The board of arrivals of one airport, in the order of the timetable. */
    List<FlightStatus> arrivals(Airport airport) {
        Instant now = world.now();
        Instant since = now.minus(BOARD_BEHIND);
        Instant until = now.plus(BOARD_AHEAD);
        Criteria candidates = Criteria.where("destination").is(airport).and("archivedAt").is(null)
                .and("departureAt").gt(since.minus(LONGEST_DELAY).minus(LONGEST_FLIGHT)).lt(until);
        return plans(candidates).stream()
                .filter(plan -> plan.expectedArrival(now).isAfter(since) && plan.expectedArrival(now).isBefore(until))
                .sorted(Comparator.comparing((FlightPlan plan) -> plan.departureAt().plus(
                        Duration.ofMinutes(plan.durationMinutes()))).thenComparing(FlightPlan::code))
                .map(plan -> FlightStatus.of(plan, now)).toList();
    }

    /** Works until the aircraft leaves its gate. After that a delay or another gate would change the past. */
    FlightStatus change(String code, OperationsRequest request) {
        if (find(code).stageAt(world.now()).compareTo(Stage.PUSHBACK) >= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "FLIGHT_DEPARTED");
        }
        mongo.updateFirst(Query.query(Criteria.where("code").is(code)),
                new Update().set("delayMinutes", request.delayMinutes()).set("gate", request.gate()), Flight.class);
        return FlightStatus.of(find(code), world.now());
    }

    private FlightPlan find(String code) {
        return plans(Criteria.where("code").is(code).and("archivedAt").is(null)).stream().findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FLIGHT_NOT_FOUND"));
    }

    private List<FlightPlan> plans(Criteria criteria) {
        Query query = Query.query(criteria);
        query.fields().include(FlightPlan.FIELDS);
        return mongo.find(query, FlightPlan.class, mongo.getCollectionName(Flight.class));
    }
}
