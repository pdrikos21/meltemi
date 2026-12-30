package io.github.pdrikos21.meltemi.flights;

import java.time.LocalDate;

/**
 * The best price of one day.
 *
 * @param date             day of departure at the origin
 * @param lowestPriceCents null when no flight of the day has a free seat
 */
record DayPrice(LocalDate date, Long lowestPriceCents) {
}
