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
    SINGLE_AISLE(36, "ABCDEF", "ABEF"),
    /** 300 seats, four of them between the two aisles. */
    TWIN_AISLE(37, "ACDEGHJK", "ACJK");

    /** Until this duration, one aisle is enough. */
    static final int LONG_FLIGHT_MINUTES = 360;

    private final int fullRows;
    private final String fullRow;
    private final String lastRow;

    Aircraft(int fullRows, String fullRow, String lastRow) {
        this.fullRows = fullRows;
        this.fullRow = fullRow;
        this.lastRow = lastRow;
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

    private static void addRow(List<Seat> seats, int row, String letters) {
        for (char letter : letters.toCharArray()) {
            seats.add(Seat.available(row + String.valueOf(letter)));
        }
    }
}
