package io.github.pdrikos21.meltemi.bookings;

import java.security.SecureRandom;

/** Short codes that people can read over the phone, for example K7MQ2X. */
final class BookingCode {

    private static final int LENGTH = 6;
    // No I, L, O, 0 and 1, because people confuse them
    private static final String ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private BookingCode() {
    }

    /** A code can come out twice. The unique index notices it, and the transaction runs again with a new one. */
    static String random() {
        return RANDOM.ints(LENGTH, 0, ALPHABET.length())
                .map(ALPHABET::charAt)
                .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                .toString();
    }
}
