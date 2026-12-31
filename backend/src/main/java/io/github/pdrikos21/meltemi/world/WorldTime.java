package io.github.pdrikos21.meltemi.world;

import java.time.Instant;

/**
 * The time of the airline, for the web app.
 *
 * @param now     what the clocks of the airline show
 * @param realNow the real time of the same moment, so everybody can see how far ahead the airline is
 * @param speed   1 means that both times pass equally fast
 */
record WorldTime(Instant now, Instant realNow, int speed) {
}
