package io.github.pdrikos21.meltemi.flights;

/** Decides which flights are late while no administrator has decided it. */
final class Punctuality {

    private Punctuality() {
    }

    /**
     * About one flight in six is late, by 10 to 75 minutes.
     *
     * <p>Only the code of the flight decides it. So every instance gives the same answer, also after a restart, and
     * nothing has to be saved.
     */
    static int usualDelay(String code) {
        int mixed = mix(code.hashCode());
        if (Math.floorMod(mixed, 6) != 0) {
            return 0;
        }
        return 10 + 5 * Math.floorMod(mixed >>> 8, 14);
    }

    /** Spreads the bits, because the codes of two days differ in one digit only. The last step of MurmurHash3. */
    private static int mix(int value) {
        int mixed = value;
        mixed ^= mixed >>> 16;
        mixed *= 0x85ebca6b;
        mixed ^= mixed >>> 13;
        mixed *= 0xc2b2ae35;
        mixed ^= mixed >>> 16;
        return mixed;
    }
}
