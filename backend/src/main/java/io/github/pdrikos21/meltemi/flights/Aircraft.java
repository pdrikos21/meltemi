package io.github.pdrikos21.meltemi.flights;

import java.util.ArrayList;
import java.util.List;

/**
 * The two cabins of Meltemi. In both of them the last row is shorter, because the rear galley takes that space.
 *
 * <p>A letter means the same place everywhere, for example C is always at an aisle. That is why the large cabin
 * has no B and no F.
 */
enum Aircraft {
    /** 220 seats, three on each side of the aisle. */
    SINGLE_AISLE(36, "ABCDEF", "ABEF", List.of(14, 26), 1_800),
    /** 300 seats, four of them between the two aisles. */
    TWIN_AISLE(37, "ACDEGHJK", "ACJK", List.of(13, 27), 4_500);

    /** Until this duration, one aisle is enough. */
    static final int LONG_FLIGHT_MINUTES = 360;

    private final int fullRows;
    private final String fullRow;
    private final String lastRow;
    /** Behind the emergency exits, where nothing may stand in the way */
    private final List<Integer> legroomRows;
    private final long legroomCents;

    Aircraft(int fullRows, String fullRow, String lastRow, List<Integer> legroomRows, long legroomCents) {
        this.fullRows = fullRows;
        this.fullRow = fullRow;
        this.lastRow = lastRow;
        this.legroomRows = legroomRows;
        this.legroomCents = legroomCents;
    }

    static Aircraft forFlightOf(int minutes) {
        return minutes <= LONG_FLIGHT_MINUTES ? SINGLE_AISLE : TWIN_AISLE;
    }

    /** Every seat of the cabin, all of them available. */
    List<Seat> seats() {
        List<Seat> seats = new ArrayList<>();
        for (int row = 1; row <= fullRows; row++) {
            addRow(seats, row, fullRow);
        }
        addRow(seats, fullRows + 1, lastRow);
        return List.copyOf(seats);
    }

    /** The numbers of the seats with more legroom. */
    List<String> legroomSeats() {
        return legroomRows.stream()
                .flatMap(row -> fullRow.chars().mapToObj(letter -> row + String.valueOf((char) letter))).toList();
    }

    /** What a seat with more legroom costs on top of the price of the flight. */
    long legroomCents() {
        return legroomCents;
    }

    /** What this seat costs on top of the price of the flight, for most seats nothing. */
    long extraCents(String seat) {
        return legroomSeats().contains(seat) ? legroomCents : 0;
    }

    private static void addRow(List<Seat> seats, int row, String letters) {
        for (char letter : letters.toCharArray()) {
            seats.add(Seat.available(row + String.valueOf(letter)));
        }
    }
}
