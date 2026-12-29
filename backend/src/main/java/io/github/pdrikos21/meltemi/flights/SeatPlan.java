package io.github.pdrikos21.meltemi.flights;

import java.util.ArrayList;
import java.util.List;

/** The cabin that every flight starts with: 36 rows of six seats and a last row of four. */
final class SeatPlan {

    static final int CAPACITY = 220;

    private static final int FULL_ROWS = 36;
    private static final String FULL_ROW = "ABCDEF";
    // The last row has no C and D, because the rear galley takes that space
    private static final String LAST_ROW = "ABEF";

    private SeatPlan() {
    }

    static List<Seat> allAvailable() {
        List<Seat> seats = new ArrayList<>(CAPACITY);
        for (int row = 1; row <= FULL_ROWS; row++) {
            addRow(seats, row, FULL_ROW);
        }
        addRow(seats, FULL_ROWS + 1, LAST_ROW);
        return List.copyOf(seats);
    }

    private static void addRow(List<Seat> seats, int row, String letters) {
        for (char letter : letters.toCharArray()) {
            seats.add(new Seat(row + String.valueOf(letter), SeatState.AVAILABLE));
        }
    }
}
