package io.github.pdrikos21.meltemi;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/** A clock that moves only when a test tells it to. */
public class TestClock extends Clock {

    private volatile Instant now;

    public TestClock(String start) {
        this.now = Instant.parse(start);
    }

    /** Goes back to a known moment, so one test cannot disturb the next. */
    public void set(String moment) {
        now = Instant.parse(moment);
    }

    public void forward(Duration duration) {
        now = now.plus(duration);
    }

    @Override
    public Instant instant() {
        return now;
    }

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return this;
    }
}
