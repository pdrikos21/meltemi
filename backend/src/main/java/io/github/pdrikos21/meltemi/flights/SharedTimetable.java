package io.github.pdrikos21.meltemi.flights;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.stream.Stream;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.cache.SharedCache;

/**
 * The parts of the timetable that everybody asks for again and again: the flights of a day for the map and the boards,
 * and the best offers for the start page.
 *
 * <p>It never answers whether a seat is free or what it costs in the end. The search and the seats ask MongoDB.
 */
@Component
class SharedTimetable {

    /** A change is forgotten at once. This is only for the moment when two instances write and read together. */
    private static final Duration DAY_IS_FRESH = Duration.ofMinutes(1);
    /** Seats are sold all the time, so an offer lives much shorter. */
    private static final Duration OFFERS_ARE_FRESH = Duration.ofSeconds(10);

    private final SharedCache cache;
    private final FlightSummaries summaries;
    private final MongoTemplate mongo;

    SharedTimetable(SharedCache cache, FlightSummaries summaries, MongoTemplate mongo) {
        this.cache = cache;
        this.summaries = summaries;
        this.mongo = mongo;
    }

    /** All the flights that leave on one day, because JSON has no list on its own that knows its type. */
    record Day(List<FlightPlan> flights) {
    }

    record Offers(List<FlightSummaries.Offer> offers) {
    }

    /** Every flight that the timetable sends off in this time, from every airport. */
    List<FlightPlan> departuresBetween(Instant from, Instant to) {
        return dayOf(from).datesUntil(dayOf(to).plusDays(1)).map(this::flightsOf).flatMap(List::stream)
                .filter(flight -> !flight.departureAt().isBefore(from) && flight.departureAt().isBefore(to)).toList();
    }

    List<FlightSummaries.Offer> offersFrom(Airport origin, Instant after, Instant before) {
        return cache.read(offersKey(origin), Offers.class, OFFERS_ARE_FRESH,
                () -> new Offers(summaries.bestOffers(origin, after, before))).offers();
    }

    /** After every change of a flight, also when it was archived. */
    void changed(String code) {
        Query query = Query.query(Criteria.where("code").is(code));
        query.fields().include(FlightPlan.FIELDS);
        changed(mongo.find(query, FlightPlan.class, mongo.getCollectionName(Flight.class)));
    }

    void changed(Collection<FlightPlan> flights) {
        cache.forget(flights.stream().flatMap(flight -> Stream.of(dayKey(dayOf(flight.departureAt())),
                offersKey(flight.origin()))).distinct().toList());
    }

    private List<FlightPlan> flightsOf(LocalDate day) {
        return cache.read(dayKey(day), Day.class, DAY_IS_FRESH, () -> new Day(load(day))).flights();
    }

    private List<FlightPlan> load(LocalDate day) {
        Query query = Query.query(Criteria.where("archivedAt").is(null)
                .and("departureAt").gte(startOf(day)).lt(startOf(day.plusDays(1))));
        query.fields().include(FlightPlan.FIELDS);
        return mongo.find(query, FlightPlan.class, mongo.getCollectionName(Flight.class));
    }

    /** The days of UTC, because they are the same for every airport. */
    private static LocalDate dayOf(Instant moment) {
        return LocalDate.ofInstant(moment, ZoneOffset.UTC);
    }

    private static Instant startOf(LocalDate day) {
        return day.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    private static String dayKey(LocalDate day) {
        return "flights:" + day;
    }

    private static String offersKey(Airport origin) {
        return "offers:" + origin;
    }
}
