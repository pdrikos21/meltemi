package io.github.pdrikos21.meltemi.status;

import com.rabbitmq.client.Channel;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import io.github.pdrikos21.meltemi.cache.SharedCache;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.world.WorldClock;

/**
 * Reports whether the API can reach a database that supports transactions and has flights to sell.
 *
 * <p>Redis and RabbitMQ are in the answer too, but Meltemi sells seats without them, so they do not change its status.
 */
@RestController
@RequestMapping("/api/v1/status")
public class StatusController {

    private static final Logger log = LoggerFactory.getLogger(StatusController.class);

    private final MongoTemplate mongo;
    private final FlightRepository flights;
    private final WorldClock world;
    private final SharedCache cache;
    private final RabbitTemplate rabbit;
    private final boolean messagesEnabled;
    private final String instance;

    public StatusController(MongoTemplate mongo, FlightRepository flights, WorldClock world, SharedCache cache,
            RabbitTemplate rabbit, @Value("${meltemi.messages.enabled}") boolean messagesEnabled,
            @Value("${meltemi.instance}") String instance) {
        this.mongo = mongo;
        this.flights = flights;
        this.world = world;
        this.cache = cache;
        this.rabbit = rabbit;
        this.messagesEnabled = messagesEnabled;
        this.instance = instance;
    }

    @GetMapping
    public ResponseEntity<SystemStatus> status() {
        String redis = word(cache.isUp());
        String messages = word(messagesEnabled && reachesRabbit());
        try {
            // "hello" describes the role of the MongoDB server that answered
            Document hello = mongo.executeCommand(new Document("hello", 1));
            String replicaSet = hello.getString("setName");
            boolean writable = hello.getBoolean("isWritablePrimary", false);
            long upcomingFlights = flights.countByArchivedAtIsNullAndDepartureAtAfter(world.now());
            return ResponseEntity.ok(new SystemStatus("UP", instance, "UP", redis, messages, replicaSet,
                    replicaSet != null && writable, upcomingFlights));
        } catch (DataAccessException e) {
            // The details stay in our log; the client only learns that the database is down
            log.warn("MongoDB is not reachable", e);
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(new SystemStatus("UP", instance, "DOWN", redis, messages, null, false, 0));
        }
    }

    private boolean reachesRabbit() {
        try {
            return Boolean.TRUE.equals(rabbit.execute(Channel::isOpen));
        } catch (AmqpException e) {
            return false;
        }
    }

    private static String word(boolean up) {
        return up ? "UP" : "DOWN";
    }
}
