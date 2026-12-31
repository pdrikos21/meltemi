package io.github.pdrikos21.meltemi.world;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Set;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.web.ApiException;

/**
 * The time of the airline. It can pass faster than the real time, so a visitor sees a flight board, depart and land
 * within minutes.
 *
 * <p>Only the flights live in this time. Holds, payments and sign-ins stay in real time, because a person needs the
 * same ten minutes to pay at any speed.
 *
 * <p>Nothing ticks here. The database keeps one moment and a speed, and every instance calculates the same time from
 * them. So a restart loses nothing, and two instances have nothing to keep in step.
 */
@Component
public class WorldClock {

    /** How far the airline may run ahead of the real time. From there it goes on at the usual speed. */
    static final Duration MAX_AHEAD = Duration.ofDays(7);

    static final Set<Integer> SPEEDS = Set.of(1, 10, 60);

    private final MongoTemplate mongo;
    private final Clock clock;

    private volatile Setting setting;

    WorldClock(MongoTemplate mongo, Clock clock) {
        this.mongo = mongo;
        this.clock = clock;
    }

    /** What the clocks of the airline show now. Everything that asks whether a flight has departed asks here. */
    public Instant now() {
        return setting().timeAt(clock.instant());
    }

    WorldTime time() {
        Instant real = clock.instant();
        Setting current = setting();
        return new WorldTime(current.timeAt(real), real, current.speedAt(real));
    }

    /** The new speed starts from the time that the airline has reached, so its clocks never jump. */
    WorldTime changeSpeed(int speed) {
        if (!SPEEDS.contains(speed)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "speed");
        }
        // MongoDB keeps milliseconds, and the other instances must calculate with the same numbers
        Instant real = clock.instant().truncatedTo(ChronoUnit.MILLIS);
        // Read again, because another instance may have changed the speed a moment ago
        Instant reached = read().timeAt(real).truncatedTo(ChronoUnit.MILLIS);
        setting = mongo.save(new Setting(Setting.ID, real, reached, speed));
        return time();
    }

    /** Throws the simulated days away. The flights that departed in them are in the future again. */
    WorldTime backToRealTime() {
        mongo.remove(Query.query(Criteria.where("id").is(Setting.ID)), Setting.class);
        setting = Setting.REAL;
        return time();
    }

    /** Learns what another instance changed. Until then this instance is behind for a second at most. */
    @Scheduled(fixedDelayString = "PT1S")
    void refresh() {
        try {
            setting = read();
        } catch (RuntimeException e) {
            // Without the database nobody can change the speed, so the last values are still right
        }
    }

    private Setting setting() {
        Setting known = setting;
        if (known == null) {
            known = read();
            setting = known;
        }
        return known;
    }

    private Setting read() {
        Setting saved = mongo.findById(Setting.ID, Setting.class);
        return saved != null ? saved : Setting.REAL;
    }
}
