package io.github.pdrikos21.meltemi.world;

import java.time.Duration;
import java.time.Instant;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * What the clock of the airline was told last. There is one of these in the database, and every instance reads it.
 *
 * @param realAt  the real moment when somebody changed the speed
 * @param worldAt the time of the airline at that moment
 * @param speed   how many seconds pass for the airline in one real second since then
 */
@Document("world")
record Setting(@Id String id, Instant realAt, Instant worldAt, int speed) {

    static final String ID = "clock";

    /** The airline lives in real time until somebody says otherwise. */
    static final Setting REAL = new Setting(ID, Instant.EPOCH, Instant.EPOCH, 1);

    /** The time of the airline at a real moment. It never runs further ahead than the limit. */
    Instant timeAt(Instant real) {
        Instant fast = worldAt.plus(Duration.between(realAt, real).multipliedBy(speed));
        Instant latest = real.plus(WorldClock.MAX_AHEAD);
        return fast.isAfter(latest) ? latest : fast;
    }

    /** The speed that the airline really has. At the limit it can only go on as fast as the real time. */
    int speedAt(Instant real) {
        return timeAt(real).equals(real.plus(WorldClock.MAX_AHEAD)) ? 1 : speed;
    }
}
