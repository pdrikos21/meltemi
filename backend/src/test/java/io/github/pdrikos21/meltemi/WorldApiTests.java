package io.github.pdrikos21.meltemi;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;

/** The time of the airline and where it puts the flights, over real HTTP and with a real MongoDB. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.email=admin@meltemi.example",
        "meltemi.admin.password=temporary-1",
        "meltemi.demo.enabled=false" })
class WorldApiTests {

    /** 11:00 in Athens */
    private static final String START = "2040-08-01T08:00:00Z";
    private static final String OWN_PASSWORD = "my-own-password-2";
    /** Leaves Athens at 13:00, two hours after the start, and takes 55 minutes */
    private static final String SOON = "AT40080113";
    private static final String SEARCH_TODAY = "/flights?from=ATH&to=SKG&date=2040-08-01";

    @TestConfiguration
    static class MovingTime {

        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock(START);
        }
    }

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private TestClock clock;

    private TestBrowser admin;

    @BeforeEach
    void startInRealTimeWithoutFlights() throws Exception {
        clock.set(START);
        flights.deleteAll();
        admin = new TestBrowser(port);
        if (login(admin, OWN_PASSWORD).statusCode() != 200) {
            login(admin, "temporary-1");
            assertThat(admin.post("/auth/change-password",
                    "{\"currentPassword\":\"temporary-1\",\"newPassword\":\"%s\"}".formatted(OWN_PASSWORD))
                    .statusCode()).isEqualTo(200);
        }
        admin.delete("/admin/world");
    }

    @Test
    void everybodyReadsTheTimeAndOnlyAdministratorsChangeIt() throws Exception {
        TestBrowser visitor = new TestBrowser(port);
        assertThat(visitor.get("/world").body()).isEqualTo("""
                {"now":"2040-08-01T08:00:00Z","realNow":"2040-08-01T08:00:00Z","speed":1}""");
        assertThat(TestBrowser.passenger(port, "maria").put("/admin/world", "{\"speed\":60}").statusCode())
                .isEqualTo(403);
        HttpResponse<String> wrong = admin.put("/admin/world", "{\"speed\":7}");
        assertThat(wrong.statusCode()).isEqualTo(400);
        assertThat(wrong.body()).contains("VALIDATION_FAILED", "[\"speed\"]");

        assertThat(admin.put("/admin/world", "{\"speed\":60}").body()).contains("\"speed\":60");
        clock.forward(Duration.ofMinutes(1));
        // One real minute was an hour for the airline
        assertThat(visitor.get("/world").body()).isEqualTo("""
                {"now":"2040-08-01T09:00:00Z","realNow":"2040-08-01T08:01:00Z","speed":60}""");

        // A new speed goes on from the time that the airline has reached
        admin.put("/admin/world", "{\"speed\":10}");
        clock.forward(Duration.ofMinutes(1));
        assertThat(visitor.get("/world").body()).isEqualTo("""
                {"now":"2040-08-01T09:10:00Z","realNow":"2040-08-01T08:02:00Z","speed":10}""");

        assertThat(admin.delete("/admin/world").body()).isEqualTo("""
                {"now":"2040-08-01T08:02:00Z","realNow":"2040-08-01T08:02:00Z","speed":1}""");
    }

    @Test
    void fastTimeStopsSevenDaysAhead() throws Exception {
        admin.put("/admin/world", "{\"speed\":60}");

        // Three real hours would be more than seven days
        clock.forward(Duration.ofHours(3));

        assertThat(admin.get("/world").body()).isEqualTo("""
                {"now":"2040-08-08T11:00:00Z","realNow":"2040-08-01T11:00:00Z","speed":1}""");
    }

    @Test
    void aFlightLeavesInTheTimeOfTheAirlineButAHoldEndsInRealTime() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-01T13:00", 0);
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T10:00", 0);
        TestBrowser maria = TestBrowser.passenger(port, "maria");
        assertThat(hold(maria, "AT40081310", "12A").statusCode()).isEqualTo(201);
        assertThat(maria.get(SEARCH_TODAY).body()).contains(SOON);

        admin.put("/admin/world", "{\"speed\":60}");
        clock.forward(Duration.ofMinutes(9));

        // Nine hours later for the airline: the flight of today has left
        assertThat(maria.get(SEARCH_TODAY).body()).isEqualTo("[]");
        assertThat(maria.get("/flights/" + SOON + "/seats").statusCode()).isEqualTo(404);
        assertThat(hold(maria, SOON, "1A").body()).contains("FLIGHT_NOT_FOUND");
        // But the person has had only nine of the ten minutes to pay
        assertThat(maria.get("/holds").body()).contains("\"seat\":\"12A\"");

        clock.forward(Duration.ofMinutes(1));
        assertThat(maria.get("/holds").body()).contains("\"flights\":[]");
    }

    @Test
    void aFlightGoesThroughItsStages() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-01T13:00", 0);
        String status = "/flights/" + SOON + "/status";
        String operations = "/admin/flights/" + SOON + "/operations";
        TestBrowser maria = TestBrowser.passenger(port, "maria");

        // Two hours before the departure the gate is known
        assertThat(maria.get(status).body()).startsWith("""
                {"flight":{"code":"AT40080113","origin":"ATH","destination":"SKG","stage":"CHECK_IN_OPEN",\
                "departure":"2040-08-01T13:00:00","expectedDeparture":"2040-08-01T13:00:00",\
                "arrival":"2040-08-01T13:55:00","expectedArrival":"2040-08-01T13:55:00","delayMinutes":0,\
                "gate":"B1"},"starts":{"CHECK_IN_OPEN":"2040-07-31T10:00:00Z","BOARDING":"2040-08-01T09:20:00Z",""");
        assertThat(maria.get("/flights/ZZ40080113/status").body()).contains("FLIGHT_NOT_FOUND");

        assertThat(maria.put(operations, "{\"delayMinutes\":45}").statusCode()).isEqualTo(403);
        assertThat(admin.put(operations, "{\"delayMinutes\":301}").body())
                .contains("VALIDATION_FAILED", "[\"delayMinutes\"]");
        assertThat(admin.put(operations, "{\"gate\":\"gate 7\"}").body()).contains("VALIDATION_FAILED", "[\"gate\"]");

        // A delay moves everything except the timetable, and the new gate is announced two hours before it leaves
        assertThat(admin.put(operations, "{\"delayMinutes\":45,\"gate\":\"A7\"}").body()).contains(
                "\"departure\":\"2040-08-01T13:00:00\",\"expectedDeparture\":\"2040-08-01T13:45:00\"",
                "\"arrival\":\"2040-08-01T13:55:00\",\"expectedArrival\":\"2040-08-01T14:40:00\"",
                "\"delayMinutes\":45,\"gate\":null");

        assertThat(stageAt("2040-08-01T10:04:00Z")).contains("\"stage\":\"CHECK_IN_OPEN\"", "\"gate\":\"A7\"");
        assertThat(stageAt("2040-08-01T10:05:00Z")).contains("\"stage\":\"BOARDING\"");
        assertThat(stageAt("2040-08-01T10:30:00Z")).contains("\"stage\":\"GATE_CLOSED\"");
        assertThat(stageAt("2040-08-01T10:45:00Z")).contains("\"stage\":\"PUSHBACK\"");
        // What has happened cannot be delayed any more
        assertThat(admin.put(operations, "{\"delayMinutes\":90}").body()).contains("FLIGHT_DEPARTED");
        assertThat(stageAt("2040-08-01T10:50:00Z")).contains("\"stage\":\"TAXIING\"");
        assertThat(stageAt("2040-08-01T10:55:00Z")).contains("\"stage\":\"TAKEOFF\"");
        assertThat(stageAt("2040-08-01T11:00:00Z")).contains("\"stage\":\"CLIMBING\"");
        assertThat(stageAt("2040-08-01T11:15:00Z")).contains("\"stage\":\"CRUISING\"");
        assertThat(stageAt("2040-08-01T11:30:00Z")).contains("\"stage\":\"DESCENDING\"");
        assertThat(stageAt("2040-08-01T11:36:00Z")).contains("\"stage\":\"LANDED\"");
        assertThat(stageAt("2040-08-01T11:40:00Z")).contains("\"stage\":\"ARRIVED\"");
        assertThat(stageAt("2040-08-01T12:10:00Z")).contains("\"stage\":\"COMPLETED\"", "\"delayMinutes\":45");
    }

    @Test
    void aBoardShowsWhatLeavesAndWhatArrivesSoon() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-01T13:00", 0);
        // Left 40 minutes ago, which is too long for a board
        schedule(Airport.ATH, Airport.HER, "2040-08-01T10:20", 0);
        // Should have left 40 minutes ago too, but waits for another 20
        schedule(Airport.ATH, Airport.RHO, "2040-08-01T10:20", 60);
        // More than half a day away
        schedule(Airport.ATH, Airport.CHQ, "2040-08-01T23:30", 0);
        schedule(Airport.SKG, Airport.ATH, "2040-08-01T12:00", 0);
        TestBrowser maria = TestBrowser.passenger(port, "maria");

        String departures = maria.get("/airports/ATH/departures").body();
        assertThat(departures).contains("\"code\":\"AR40080110\",\"origin\":\"ATH\",\"destination\":\"RHO\","
                + "\"stage\":\"BOARDING\"", "\"code\":\"" + SOON + "\"")
                .doesNotContain("AH40080110", "AC40080123", "TA40080112");
        // In the order of the timetable, also when the earlier flight leaves later
        assertThat(departures.indexOf("AR40080110")).isLessThan(departures.indexOf(SOON));

        assertThat(maria.get("/airports/ATH/arrivals").body()).startsWith("[{\"code\":\"TA40080112\"")
                .contains("\"expectedArrival\":\"2040-08-01T12:55:00\"").doesNotContain(SOON);
        assertThat(maria.get("/airports/SKG/arrivals").body()).contains(SOON);
        assertThat(maria.get("/airports/XXX/departures").statusCode()).isEqualTo(400);
        // The board of an airport is for everybody
        assertThat(new TestBrowser(port).get("/airports/ATH/departures").body()).isEqualTo(departures);
    }

    @Test
    void theMapKnowsEveryFlightInTheAir() throws Exception {
        // Took off ten minutes after its departure
        schedule(Airport.ATH, Airport.SKG, "2040-08-01T10:20", 0);
        // Still on its way to the runway
        schedule(Airport.ATH, Airport.HER, "2040-08-01T10:55", 0);
        // Should be in the air, but waits at its gate
        schedule(Airport.ATH, Airport.RHO, "2040-08-01T10:20", 60);
        // Has landed, and lands before the first one
        schedule(Airport.CHQ, Airport.ATH, "2040-08-01T10:08", 0);
        TestBrowser visitor = new TestBrowser(port);

        assertThat(visitor.get("/flights/airborne").body())
                .startsWith("[{\"flight\":{\"code\":\"AT40080110\"")
                .contains("\"stage\":\"DESCENDING\"", "\"TAKEOFF\":\"2040-08-01T07:30:00Z\"",
                        "\"LANDED\":\"2040-08-01T08:10:00Z\"")
                .doesNotContain("AH40080110", "AR40080110", "CA40080110");

        // Ten minutes later one has landed and the next one flies
        clock.forward(Duration.ofMinutes(10));
        assertThat(visitor.get("/flights/airborne").body()).contains("AH40080110").doesNotContain("AT40080110");
    }

    /** What a passenger reads about the flight of today at this real moment. */
    private String stageAt(String moment) throws Exception {
        clock.set(moment);
        return admin.get("/flights/" + SOON + "/status").body();
    }

    /** @param delayMinutes decided by an administrator, so the test does not depend on which flights are late */
    private void schedule(Airport origin, Airport destination, String departure, int delayMinutes) {
        Flight flight = Flight.schedule(origin, destination, LocalDateTime.parse(departure), 55, 6_900);
        flights.insert(new Flight(null, flight.code(), origin, destination, flight.departureAt(),
                flight.durationMinutes(), flight.priceCents(), flight.seats(), null, null, delayMinutes));
    }

    private static HttpResponse<String> hold(TestBrowser browser, String code, String seat) throws Exception {
        return browser.post("/flights/" + code + "/holds", "{\"seat\":\"" + seat + "\"}",
                UUID.randomUUID().toString());
    }

    private static HttpResponse<String> login(TestBrowser browser, String password) throws Exception {
        return browser.post("/auth/login",
                "{\"login\":\"admin@meltemi.example\",\"password\":\"%s\"}".formatted(password));
    }
}
