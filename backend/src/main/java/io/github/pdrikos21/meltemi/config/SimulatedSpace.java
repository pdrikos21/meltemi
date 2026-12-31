package io.github.pdrikos21.meltemi.config;

import java.util.concurrent.Callable;

/**
 * Says whether the current thread belongs to a simulation.
 *
 * <p>Such a thread runs the same code as a real passenger, but it works in a database of its own, see Databases.
 */
public final class SimulatedSpace {

    private static final ThreadLocal<Boolean> INSIDE = ThreadLocal.withInitial(() -> false);

    private SimulatedSpace() {
    }

    public static boolean isEntered() {
        return INSIDE.get();
    }

    /** Leaves the space in every case, because the thread may work for somebody else afterwards. */
    public static <T> T inside(Callable<T> work) throws Exception {
        INSIDE.set(true);
        try {
            return work.call();
        } finally {
            INSIDE.remove();
        }
    }
}
