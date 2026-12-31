package io.github.pdrikos21.meltemi.config;

/** Creates indexes, and with them the collections. The database of a simulation needs the same ones as the real one. */
public interface DatabaseSetup {

    void createIndexes();
}
