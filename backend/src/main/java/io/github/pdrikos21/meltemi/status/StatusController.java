package io.github.pdrikos21.meltemi.status;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.world.WorldClock;

/** Reports whether the API can reach a database that supports transactions and has flights to sell. */
@RestController
@RequestMapping("/api/v1/status")
public class StatusController {

    private static final Logger log = LoggerFactory.getLogger(StatusController.class);

    private final MongoTemplate mongo;
    private final FlightRepository flights;
    private final WorldClock world;

    public StatusController(MongoTemplate mongo, FlightRepository flights, WorldClock world) {
        this.mongo = mongo;
        this.flights = flights;
        this.world = world;
    }

    @GetMapping
    public ResponseEntity<SystemStatus> status() {
        try {
            // "hello" describes the role of the MongoDB server that answered
            Document hello = mongo.executeCommand(new Document("hello", 1));
            String replicaSet = hello.getString("setName");
            boolean writable = hello.getBoolean("isWritablePrimary", false);
            long upcomingFlights = flights.countByArchivedAtIsNullAndDepartureAtAfter(world.now());
            return ResponseEntity.ok(new SystemStatus("UP", "UP", replicaSet, replicaSet != null && writable,
                    upcomingFlights));
        } catch (DataAccessException e) {
            // The details stay in our log; the client only learns that the database is down
            log.warn("MongoDB is not reachable", e);
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(new SystemStatus("UP", "DOWN", null, false, 0));
        }
    }
}
