package io.github.pdrikos21.meltemi.inventory;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexOperations;
import org.springframework.scheduling.annotation.EnableScheduling;

import io.github.pdrikos21.meltemi.config.DatabaseSetup;
import io.github.pdrikos21.meltemi.flights.Flight;

/** Prepares the indexes of the holds and turns on the scheduled jobs. */
@Configuration
@EnableScheduling
class InventorySetup implements ApplicationRunner, DatabaseSetup {

    private final MongoTemplate mongo;

    InventorySetup(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void run(ApplicationArguments args) {
        createIndexes();
    }

    @Override
    public void createIndexes() {
        IndexOperations indexes = mongo.indexOps(HoldRequest.class);
        indexes.createIndex(new Index().on("requestKey", Sort.Direction.ASC).unique().named("request_key_unique"));
        indexes.createIndex(new Index().on("deleteAt", Sort.Direction.ASC).expire(0).named("expiry"));
        // The cleanup looks for ended holds every few seconds, and only held seats have an end
        mongo.indexOps(Flight.class).createIndex(
                new Index().on("seats.expiresAt", Sort.Direction.ASC).named("hold_ends"));
    }
}
