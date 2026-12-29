package io.github.pdrikos21.meltemi.accounts;

import java.security.SecureRandom;

/** Random codes that people read once and write down: reactivation codes and temporary passwords. */
final class SecretCode {

    private static final int LENGTH = 12;
    private static final String LETTERS = "abcdefghjkmnpqrstuvwxyz";
    // No i, l, o, 0 and 1, because people confuse them
    private static final String DIGITS = "23456789";
    private static final String ALPHABET = LETTERS + DIGITS;
    private static final SecureRandom RANDOM = new SecureRandom();

    private SecretCode() {
    }

    /** Always has a digit, so it also follows the password rules. */
    static String random() {
        String code;
        do {
            code = RANDOM.ints(LENGTH, 0, ALPHABET.length())
                    .map(ALPHABET::charAt)
                    .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                    .toString();
        } while (code.chars().noneMatch(Character::isDigit));
        return code;
    }
}
