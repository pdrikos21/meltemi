package io.github.pdrikos21.meltemi;

import static io.github.pdrikos21.meltemi.Together.allAtOnce;
import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.WebSocketHandshakeException;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletionException;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Import;
import org.testcontainers.mongodb.MongoDBContainer;

import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.flights.Seat;
import io.github.pdrikos21.meltemi.flights.SeatState;

/**
 * The promise of Meltemi: two complete instances of the API, one database, one last seat.
 *
 * <p>The instances have their own web server, their own beans and their own connections. They share only MongoDB,
 * so nothing in the memory of one of them can protect a seat.
 */
@Import(TestcontainersConfiguration.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
// No other test uses this email, so Spring cannot reuse an application where the password was already changed
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.email=two-instances@meltemi.example",
        "meltemi.admin.password=temporary-1",
        "meltemi.demo.enabled=false",
        // Tests usually run without the measurements for Prometheus
        "spring.test.metrics.export=true" })
class TwoInstancesTests {

    private static final int PASSENGERS = 100;
    private static final String LAST_SEAT = "14C";

    @Value("${local.server.port}")
    private int first;

    private int second;
    private ConfigurableApplicationContext secondInstance;

    @Autowired
    private MongoDBContainer database;

    @Autowired
    private FlightRepository flights;

    @BeforeAll
    void startTheSecondInstance() {
        secondInstance = SpringApplication.run(MeltemiApplication.class,
                "--server.port=0",
                "--spring.mongodb.uri=" + database.getReplicaSetUrl(),
                "--meltemi.admin.password=",
                "--meltemi.demo.enabled=false");
        second = secondInstance.getEnvironment().getRequiredProperty("local.server.port", Integer.class);
    }

    @AfterAll
    void stopTheSecondInstance() {
        if (secondInstance != null) {
            secondInstance.close();
        }
    }

    @Test
    void oneHundredPassengersAndOneSeat() throws Exception {
        String flight = flights.insert(almostFull()).code();
        List<Callable<TestBrowser>> arrivals = new ArrayList<>();
        for (int i = 0; i < PASSENGERS; i++) {
            String username = "passenger" + i;
            // Everyone signs in at one instance and presses the button on the other
            int home = i % 2 == 0 ? first : second;
            int other = i % 2 == 0 ? second : first;
            arrivals.add(() -> TestBrowser.passenger(home, username).through(other));
        }
        List<TestBrowser> passengers = allAtOnce(arrivals);
        List<String> keys = passengers.stream().map(passenger -> key()).toList();
        List<Callable<HttpResponse<String>>> presses = new ArrayList<>();
        for (int i = 0; i < PASSENGERS; i++) {
            TestBrowser passenger = passengers.get(i);
            String key = keys.get(i);
            presses.add(() -> hold(passenger, flight, LAST_SEAT, key));
        }

        List<HttpResponse<String>> answers = allAtOnce(presses);

        assertThat(answers).filteredOn(answer -> answer.statusCode() == 201).hasSize(1);
        assertThat(answers).filteredOn(answer -> answer.statusCode() == 409
                && answer.body().contains("SEAT_UNAVAILABLE")).hasSize(PASSENGERS - 1);

        // The winner asks again through the other instance, finds the same hold and buys the seat there
        int winner = answers.stream().map(HttpResponse::statusCode).toList().indexOf(201);
        TestBrowser lucky = passengers.get(winner).through(winner % 2 == 0 ? first : second);
        assertThat(hold(lucky, flight, LAST_SEAT, keys.get(winner)).body()).isEqualTo(answers.get(winner).body());
        String holdId = value(answers.get(winner), "holdId");
        HttpResponse<String> ticket = lucky.post("/bookings", """
                {"paymentId":"%s","tickets":[{"holdId":"%s",\
                "passenger":{"fullName":"Lucky One","passport":"AB1234567"}}]}"""
                .formatted(value(pay(lucky, holdId), "paymentId"), holdId), key());
        assertThat(ticket.statusCode()).isEqualTo(201);

        // Both instances agree that the flight is full
        for (int port : List.of(first, second)) {
            TestBrowser anyone = passengers.getFirst().through(port);
            assertThat(anyone.get("/flights/" + flight + "/seats").body()).contains("\"availableSeats\":0");
            assertThat(anyone.get("/flights?from=ATH&to=SKG&date=2040-08-13").body()).isEqualTo("[]");
        }
    }

    @Test
    void thePriceNeverChangesUnderAPassenger() throws Exception {
        TestBrowser admin = admin();
        TestBrowser maria = TestBrowser.passenger(second, "maria");
        for (int day = 1; day <= 20; day++) {
            String flight = flights.insert(Flight.schedule(Airport.ATH, Airport.SKG,
                    LocalDateTime.of(2040, 9, day, 10, 0), 55, 6_900)).code();
            Callable<HttpResponse<String>> changePrice =
                    () -> admin.patch("/admin/flights/" + flight + "/price", "{\"priceCents\":9900}");
            Callable<HttpResponse<String>> takeSeat = () -> hold(maria, flight, "1A", key());

            List<HttpResponse<String>> answers = allAtOnce(List.of(changePrice, takeSeat));

            // Either the new price came first and maria pays it, or she came first and the old price stays
            boolean changed = answers.get(0).statusCode() == 200;
            if (!changed) {
                assertThat(answers.get(0).body()).contains("SEATS_TAKEN");
            }
            assertThat(answers.get(1).statusCode()).isEqualTo(201);
            long price = changed ? 9_900 : 6_900;
            assertThat(flights.findByCode(flight).orElseThrow().priceCents()).isEqualTo(price);
            assertThat(pay(maria, value(answers.get(1), "holdId")).body()).contains("\"amountCents\":" + price);
        }
    }

    @Test
    void aViewerHearsAboutASeatOfTheOtherInstance() throws Exception {
        String flight = flights.insert(Flight.schedule(Airport.ATH, Airport.SKG,
                LocalDateTime.of(2040, 10, 1, 10, 0), 55, 6_900)).code();
        TestBrowser viewer = TestBrowser.passenger(second, "viewer");
        TestBrowser buyer = TestBrowser.passenger(first, "buyer");
        BlockingQueue<String> messages = viewer.watch("/flights/" + flight + "/live", "http://localhost:" + second);

        String holdId = value(hold(buyer, flight, "7A", key()), "holdId");
        waitForSeat(viewer, messages, flight, "{\"number\":\"7A\",\"status\":\"HELD\"}");

        buyer.delete("/holds/" + holdId);
        waitForSeat(viewer, messages, flight, "{\"number\":\"7A\",\"status\":\"FREE\"}");
    }

    @Test
    void aGuesserDoesNotLockAPassengerWhoIsSomewhereElse() throws Exception {
        TestBrowser.passenger(first, "careful");
        TestBrowser guesser = new TestBrowser(first);
        String wrong = "{\"login\":\"careful\",\"password\":\"wrong\"}";
        for (int i = 0; i < 10; i++) {
            // Changing the instance does not help, because they count together
            TestBrowser next = i % 2 == 0 ? guesser : guesser.through(second);
            assertThat(next.postFrom("203.0.113.7", "/auth/login", wrong).statusCode()).isEqualTo(401);
        }

        assertThat(guesser.postFrom("203.0.113.7", "/auth/login", wrong).statusCode()).isEqualTo(429);
        assertThat(new TestBrowser(second).postFrom("198.51.100.4", "/auth/login",
                "{\"login\":\"careful\",\"password\":\"password1\"}").statusCode()).isEqualTo(200);
    }

    @Test
    void onlyOurOwnPagesOpenTheSocket() throws Exception {
        String path = "/flights/AT40100110/live";
        String ourSite = "http://localhost:" + first;
        TestBrowser stranger = new TestBrowser(first);
        TestBrowser passenger = TestBrowser.passenger(first, "socket");

        assertThat(refusal(() -> stranger.watch(path, ourSite))).isEqualTo(401);
        // The browser of a passenger sends the cookie also for the page of somebody else
        assertThat(refusal(() -> passenger.watch(path, "https://evil.example"))).isEqualTo(403);
        assertThat(passenger.watch(path, ourSite)).isEmpty();
    }

    @Test
    void prometheusHearsAboutEverythingOnce() throws Exception {
        String flight = flights.insert(Flight.schedule(Airport.ATH, Airport.SKG,
                LocalDateTime.of(2040, 10, 2, 10, 0), 55, 6_900)).code();
        TestBrowser fast = TestBrowser.passenger(first, "fast");
        TestBrowser slow = TestBrowser.passenger(first, "slow");
        String before = measurements();

        String holdId = value(hold(fast, flight, "7A", key()), "holdId");
        assertThat(hold(slow, flight, "7A", key()).statusCode()).isEqualTo(409);
        String booking = """
                {"paymentId":"%s","tickets":[{"holdId":"%s",\
                "passenger":{"fullName":"Fast One","passport":"AB1234567"}}]}"""
                .formatted(value(pay(fast, holdId), "paymentId"), holdId);
        String key = key();
        String code = value(fast.post("/bookings", booking, key), "code");
        // The answer got lost, and the second request sells nothing
        assertThat(fast.post("/bookings", booking, key).statusCode()).isEqualTo(201);
        assertThat(fast.post("/bookings/" + code + "/cancel", "", key()).statusCode()).isEqualTo(200);

        String after = measurements();
        for (String one : List.of("meltemi_holds_total{result=\"held\"}", "meltemi_holds_total{result=\"taken\"}",
                "meltemi_tickets_total{result=\"sold\"}", "meltemi_tickets_total{result=\"cancelled\"}")) {
            assertThat(measured(after, one) - measured(before, one)).as(one).isEqualTo(1);
        }
        assertThat(after).contains("meltemi_transactions_repeated_total", "meltemi_outbox_waiting", "meltemi_viewers",
                "http_server_requests_seconds_bucket{", "uri=\"/api/v1/flights/{code}/holds\"")
                .doesNotContain("Fast One", "AB1234567", holdId);
    }

    /** What Prometheus reads from the first instance. */
    private String measurements() throws Exception {
        HttpRequest request = HttpRequest.newBuilder(
                URI.create("http://localhost:" + first + "/actuator/prometheus")).build();
        HttpResponse<String> answer = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
        assertThat(answer.statusCode()).isEqualTo(200);
        return answer.body();
    }

    private static double measured(String measurements, String name) {
        return measurements.lines().filter(line -> line.startsWith(name + " "))
                .mapToDouble(line -> Double.parseDouble(line.substring(name.length() + 1))).findFirst().orElseThrow();
    }

    /** Reads the seats after every message, like the web app, until one of them shows the seat as expected. */
    private static void waitForSeat(TestBrowser viewer, BlockingQueue<String> messages, String flight, String seat)
            throws Exception {
        do {
            assertThat(messages.poll(10, TimeUnit.SECONDS)).as("a message about %s", seat).isEqualTo("changed");
        } while (!viewer.get("/flights/" + flight + "/seats").body().contains(seat));
    }

    /** @return the status that the server gave instead of a socket, 0 when it opened one */
    private static int refusal(Runnable watch) {
        try {
            watch.run();
            return 0;
        } catch (CompletionException e) {
            return ((WebSocketHandshakeException) e.getCause()).getResponse().statusCode();
        }
    }

    /** A flight with every seat sold except one. */
    private static Flight almostFull() {
        Flight empty = Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.of(2040, 8, 13, 10, 0), 55, 6_900);
        List<Seat> seats = empty.seats().stream()
                .map(seat -> seat.number().equals(LAST_SEAT) ? seat
                        : new Seat(seat.number(), SeatState.BOOKED, "h_sold", "somebody", null))
                .toList();
        return new Flight(null, empty.code(), empty.origin(), empty.destination(), empty.departureAt(),
                empty.durationMinutes(), empty.priceCents(), seats, null, null, null);
    }

    private TestBrowser admin() throws Exception {
        TestBrowser admin = new TestBrowser(first);
        admin.post("/auth/login", "{\"login\":\"two-instances@meltemi.example\",\"password\":\"temporary-1\"}");
        admin.post("/auth/change-password",
                "{\"currentPassword\":\"temporary-1\",\"newPassword\":\"my-own-password-2\"}");
        assertThat(admin.get("/admin/flights").statusCode()).isEqualTo(200);
        return admin;
    }

    private static HttpResponse<String> hold(TestBrowser browser, String flight, String seat, String key)
            throws Exception {
        return browser.post("/flights/" + flight + "/holds", "{\"seat\":\"" + seat + "\"}", key);
    }

    private static HttpResponse<String> pay(TestBrowser browser, String holdId) throws Exception {
        return browser.post("/payments",
                "{\"holdIds\":[\"%s\"],\"cardNumber\":\"4242424242424242\"}".formatted(holdId));
    }

    /** Reads one text value from a JSON answer. */
    private static String value(HttpResponse<String> answer, String name) {
        return answer.body().replaceAll(".*\"" + name + "\":\"([^\"]+)\".*", "$1");
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }
}
