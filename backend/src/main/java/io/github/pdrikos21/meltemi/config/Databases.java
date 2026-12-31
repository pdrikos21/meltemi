package io.github.pdrikos21.meltemi.config;

import java.util.List;

import com.mongodb.client.MongoClient;

import org.springframework.boot.mongodb.autoconfigure.MongoConnectionDetails;
import org.springframework.data.mongodb.core.SimpleMongoClientDatabaseFactory;

/**
 * Gives every thread its database: the real one, or the one of the simulation.
 *
 * <p>Everything in Meltemi reaches MongoDB through here, also inside a transaction. So a simulation can use the real
 * code without any way to touch a real flight. DatabasesConfiguration creates it.
 */
public class Databases extends SimpleMongoClientDatabaseFactory {

    private final String simulated;

    Databases(MongoClient client, MongoConnectionDetails details) {
        super(client, details.getConnectionString().getDatabase());
        this.simulated = details.getConnectionString().getDatabase() + "_simulation";
    }

    @Override
    protected String getDefaultDatabaseName() {
        // The constructor of the parent does not ask for it, so the name is always set here
        return SimulatedSpace.isEntered() ? simulated : super.getDefaultDatabaseName();
    }

    /** Throws the last simulation away. It names its database, so a mistake elsewhere can never empty the real one. */
    public void renewSimulation(List<DatabaseSetup> setups) throws Exception {
        getMongoCluster().getDatabase(simulated).drop();
        SimulatedSpace.inside(() -> {
            setups.forEach(DatabaseSetup::createIndexes);
            return null;
        });
    }
}
