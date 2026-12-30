package io.github.pdrikos21.meltemi.bookings;

import java.security.SecureRandom;
import java.util.Base64;

/**
 * The secret inside the QR code of a ticket.
 *
 * <p>The booking code is short, because people read it aloud. This one is only for cameras,
 * so it is long enough that nobody can guess it, and it says nothing about the booking.
 */
final class BoardingToken {

    private static final int BYTES = 16;
    private static final SecureRandom RANDOM = new SecureRandom();

    private BoardingToken() {
    }

    static String random() {
        byte[] bytes = new byte[BYTES];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
