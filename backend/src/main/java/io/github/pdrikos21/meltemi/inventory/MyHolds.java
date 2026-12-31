package io.github.pdrikos21.meltemi.inventory;

import java.time.Instant;
import java.util.List;

import io.github.pdrikos21.meltemi.flights.SearchResult;

/**
 * Every seat that a passenger holds right now, on any flight. This is what one payment covers.
 *
 * @param now     time of the server, so a wrong clock on the device cannot break the countdown
 * @param flights the next departure first, each with at least one hold
 */
record MyHolds(Instant now, List<HeldFlight> flights) {

    record HeldFlight(SearchResult flight, List<SeatMap.MyHold> holds) {
    }
}
