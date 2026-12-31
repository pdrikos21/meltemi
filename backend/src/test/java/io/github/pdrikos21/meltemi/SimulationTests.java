package io.github.pdrikos21.meltemi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import com.mongodb.client.MongoClient;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;

/** Runs every scenario as a visitor does, and checks that no real flight ever hears about it. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.demo.enabled=false",
        "meltemi.simulation.enabled=true",
        // As few as on a small server, see FlightTurns
        "meltemi.test.places=5" })
class SimulationTests {

    /** What a simulation writes. None of it may appear in the real database. */
    private static final List<String> SHARED_NAMES =
            List.of("bookings", "payments", "outbox", "hold_requests", "completed_requests");

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private MongoTemplate mongo;

    @Autowired
    private MongoClient client;

    @Autowired
    private FlightRepository flights;

    private TestBrowser visitor;
    private Flight real;

    @BeforeEach
    void startWithOneRealFlight() {
        visitor = new TestBrowser(port);
        flights.deleteAll();
        real = flights.insert(Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.of(2040, 8, 13, 10, 0), 55,
                6_900));
    }

    @Test
    void twoTravellersAndOneSeat() throws Exception {
        String end = run("ONE_SEAT");

        assertThat(end).contains("\"TICKETS\":2", "\"SEAT_WAS_TAKEN\":1", "\"TOLD_SOLD_OUT\":1", "\"CANCELLED\":1",
                "\"CONFIRMED_TWICE\":2");
    }

    @Test
    void aThousandBookingsAtOnce() throws Exception {
        assertThat(run("THOUSAND_BOOKINGS")).contains("\"TICKETS\":1000").doesNotContain("TOLD_SOLD_OUT");
    }

    @Test
    void aThousandPeopleAndOneFlight() throws Exception {
        assertThat(run("SOLD_OUT")).contains("\"TICKETS\":220", "\"TOLD_SOLD_OUT\":780",
                "\"seats\":\"" + "B".repeat(220) + "\"");
    }

    @Test
    void theBankGoesAwayAndNobodyPaysTwice() throws Exception {
        assertThat(run("PAYMENT_OUTAGE")).contains("\"TICKETS\":200", "\"UNHEARD_PAYMENTS\":", "\"ASKED_AGAIN\":");
    }

    @Test
    void theAirportClosesAndEverybodyGetsTheMoneyBackOnce() throws Exception {
        assertThat(run("AIRPORT_CLOSED")).contains("\"CANCELLED\":300", "\"ALREADY_CANCELLED\":300",
                "\"seats\":\"" + "F".repeat(220) + "\"");
    }

    /** Starts a scenario, tries to start another one in the meantime, and waits for the end. */
    @Test
    void oneAddressStartsOnlySoManySimulations() throws Exception {
        TestBrowser eager = new TestBrowser(port);
        String start = "{\"scenario\":\"ONE_SEAT\"}";
        // SimulationController.STARTS_PER_ADDRESS. The first one runs, and the next ones hear that it does
        for (int i = 0; i < 20; i++) {
            assertThat(eager.postFrom("203.0.113.40", "/simulation", start).statusCode()).isIn(202, 409);
        }

        assertThat(eager.postFrom("203.0.113.40", "/simulation", start).statusCode()).isEqualTo(429);
        assertThat(eager.postFrom("203.0.113.41", "/simulation", start).statusCode()).isIn(202, 409);
        // The next test needs a simulation that has ended
        await().atMost(Duration.ofSeconds(90)).untilAsserted(() -> assertThat(visitor.get("/simulation").body())
                .containsAnyOf("\"DONE\"", "\"FAILED\""));
    }

    private String run(String scenario) throws Exception {
        Set<String> collections = mongo.getCollectionNames();
        assertThat(visitor.post("/simulation", "{\"scenario\":\"" + scenario + "\"}").statusCode()).isEqualTo(202);
        assertThat(new TestBrowser(port).post("/simulation", "{\"scenario\":\"SOLD_OUT\"}").body())
                .contains("SIMULATION_RUNNING");
        await().atMost(Duration.ofSeconds(90)).untilAsserted(() -> assertThat(visitor.get("/simulation").body())
                .contains("\"scenario\":\"" + scenario + "\"").containsAnyOf("\"DONE\"", "\"FAILED\""));

        String end = visitor.get("/simulation").body();
        assertThat(end).contains("\"state\":\"DONE\"", "\"ok\":true").doesNotContain("\"ok\":false");

        // The simulation had its own flights and tickets, and the real database never saw them
        assertThat(client.getDatabase(mongo.getDb().getName() + "_simulation").getCollection("bookings")
                .countDocuments()).isPositive();
        for (String name : collections) {
            if (SHARED_NAMES.contains(name)) {
                assertThat(mongo.getCollection(name).countDocuments()).as(name).isZero();
            }
        }
        assertThat(flights.findAll()).containsExactly(real);
        assertThat(mongo.getCollection("flights").countDocuments(new Document("seats.state",
                new Document("$ne", "AVAILABLE")))).isZero();
        return end;
    }
}
