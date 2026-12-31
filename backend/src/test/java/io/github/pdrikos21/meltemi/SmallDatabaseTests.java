package io.github.pdrikos21.meltemi;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import com.mongodb.client.ClientSession;
import com.mongodb.client.MongoClient;

import org.bson.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.inventory.Hold;
import io.github.pdrikos21.meltemi.inventory.HoldService;

/** A small server, where MongoDB lets only five writes work at the same time. See FlightTurns. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "meltemi.demo.enabled=false",
        "meltemi.test.places=5" })
class SmallDatabaseTests {

    private static final int CROWD = 40;

    @Autowired
    private MongoTemplate mongo;

    @Autowired
    private MongoClient client;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private HoldService holds;

    @Test
    void aCrowdDoesNotStopTheSaleOfAnotherInstance() throws Exception {
        flights.deleteAll();
        Flight flight = flights.insert(Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.of(2040, 8, 13, 10, 0),
                55, 6_900));
        mongo.createCollection("parts_of_a_sale");
        Duration sale;
        try (ClientSession session = client.startSession();
                ExecutorService crowd = Executors.newFixedThreadPool(CROWD)) {
            // The other instance is in the middle of a sale, so everybody else has to wait for this flight
            session.startTransaction();
            mongo.getCollection("flights").updateOne(session, new Document("code", flight.code()),
                    new Document("$set", new Document("touched", true)));

            List<Future<Hold>> answers = new ArrayList<>();
            for (int i = 0; i < CROWD; i++) {
                String who = "traveller-" + i;
                String seat = flight.seats().get(i).number();
                answers.add(crowd.submit(() -> holds.hold(who, "first", flight.code(), seat)));
            }
            Thread.sleep(2_000);

            // As many writes as a real sale. Each of them needs a place in MongoDB
            long start = System.nanoTime();
            for (int part = 0; part < 6; part++) {
                mongo.getCollection("parts_of_a_sale").insertOne(session, new Document("part", part));
            }
            session.commitTransaction();
            sale = Duration.ofNanos(System.nanoTime() - start);

            for (Future<Hold> answer : answers) {
                assertThat(answer.get().holdId()).startsWith("h_");
            }
        }
        assertThat(sale).isLessThan(Duration.ofSeconds(10));
    }
}
