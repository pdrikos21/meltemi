package io.github.pdrikos21.meltemi.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

import io.github.pdrikos21.meltemi.TestBrowser;
import io.github.pdrikos21.meltemi.TestClock;
import io.github.pdrikos21.meltemi.TestcontainersConfiguration;
import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.flights.Seat;

/** Holding seats over real HTTP and with a real MongoDB, also with many passengers at once. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.password=",
        "meltemi.demo.enabled=false" })
class HoldApiTests {

    private static final String CODE = "AT40081310";

    @TestConfiguration
    static class MovingTime {

        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock("2040-08-01T08:00:00Z");
        }
    }

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private HoldService holdService;

    @Autowired
    private TestClock clock;

    @BeforeEach
    void startWithAnEmptyFlight() {
        flights.deleteAll();
        flights.insert(Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.of(2040, 8, 13, 10, 0), 55, 6_900));
    }

    @Test
    void everyPassengerSeesTheOwnHoldsApart() throws Exception {
        TestBrowser maria = passenger("maria");
        TestBrowser nikos = passenger("nikos");

        HttpResponse<String> held = hold(maria, "12A", key());

        assertThat(held.statusCode()).isEqualTo(201);
        assertThat(held.body()).contains("\"holdId\":\"h_", "\"seat\":\"12A\"",
                "\"expiresAt\":\"2040-08-");
        assertThat(seats(maria)).contains("{\"number\":\"12A\",\"status\":\"MINE\"}", "\"availableSeats\":219",
                "\"myHolds\":[" + held.body() + "]");
        assertThat(seats(nikos)).contains("{\"number\":\"12A\",\"status\":\"HELD\"}", "\"myHolds\":[]")
                .doesNotContain("h_");
    }

    @Test
    void onlyOneOfManyPassengersGetsTheSeat() throws Exception {
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < 20; i++) {
            TestBrowser browser = passenger("racer" + i);
            attempts.add(() -> hold(browser, "1A", key()).statusCode());
        }

        List<Integer> answers = allAtOnce(attempts);

        assertThat(answers).containsOnly(201, 409);
        assertThat(answers).containsOnlyOnce(201);
    }

    @Test
    void aRepeatedRequestReturnsTheFirstAnswer() throws Exception {
        TestBrowser maria = passenger("maria");
        String key = key();

        // The same click arrives eight times at the same moment
        List<String> answers = allAtOnce(Collections.nCopies(8, () -> hold(maria, "2B", key).body()));
        assertThat(answers).allMatch(answers.getFirst()::equals);
        assertThat(answers.getFirst()).contains("\"seat\":\"2B\"");

        clock.forward(Duration.ofMinutes(3));
        assertThat(hold(maria, "2B", key).body()).isEqualTo(answers.getFirst());

        HttpResponse<String> otherSeat = hold(maria, "2C", key);
        assertThat(otherSeat.statusCode()).isEqualTo(409);
        assertThat(otherSeat.body()).contains("IDEMPOTENCY_KEY_REUSED");
    }

    @Test
    void anEndedHoldNeverHurtsTheNextPassenger() throws Exception {
        TestBrowser maria = passenger("maria");
        TestBrowser nikos = passenger("nikos");
        String key = key();
        String firstHold = id(hold(maria, "3C", key));

        clock.forward(HoldService.HOLD_TIME.minusSeconds(1));
        assertThat(hold(nikos, "3C", key()).statusCode()).isEqualTo(409);

        // The seat is free at once, although no cleanup has run yet
        clock.forward(Duration.ofSeconds(1));
        assertThat(seats(maria)).contains("{\"number\":\"3C\",\"status\":\"FREE\"}", "\"availableSeats\":220");
        assertThat(hold(nikos, "3C", key()).statusCode()).isEqualTo(201);

        // Three late visitors from the past: a release, a repeated request and the cleanup
        maria.delete("/holds/" + firstHold);
        assertThat(id(hold(maria, "3C", key))).isEqualTo(firstHold);
        holdService.freeEndedHolds();
        assertThat(seats(nikos)).contains("{\"number\":\"3C\",\"status\":\"MINE\"}");
        assertThat(seats(maria)).contains("{\"number\":\"3C\",\"status\":\"HELD\"}");
    }

    @Test
    void theCleanupFreesOnlyEndedHolds() throws Exception {
        TestBrowser maria = passenger("maria");
        hold(maria, "4A", key());
        clock.forward(Duration.ofMinutes(6));
        hold(maria, "4B", key());
        clock.forward(Duration.ofMinutes(6));

        holdService.freeEndedHolds();

        Flight flight = flights.findByCode(CODE).orElseThrow();
        assertThat(flight.seats().stream().filter(seat -> seat.holdId() != null).map(Seat::number).toList())
                .containsExactly("4B");
    }

    @Test
    void onlyTheHolderCanRelease() throws Exception {
        TestBrowser maria = passenger("maria");
        TestBrowser nikos = passenger("nikos");
        String key = key();
        String holdId = id(hold(maria, "5D", key));

        nikos.delete("/holds/" + holdId);
        assertThat(seats(maria)).contains("{\"number\":\"5D\",\"status\":\"MINE\"}");

        assertThat(maria.delete("/holds/" + holdId).statusCode()).isEqualTo(204);
        assertThat(seats(nikos)).contains("{\"number\":\"5D\",\"status\":\"FREE\"}");
        // Repeating the old request does not take the seat again
        hold(maria, "5D", key);
        assertThat(seats(nikos)).contains("{\"number\":\"5D\",\"status\":\"FREE\"}");
    }

    @Test
    void onePassengerHoldsAtMostFourSeats() throws Exception {
        TestBrowser maria = passenger("maria");
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (String seat : List.of("6A", "6B", "6C", "6D", "6E", "6F")) {
            attempts.add(() -> hold(maria, seat, key()).statusCode());
        }

        List<Integer> answers = allAtOnce(attempts);

        assertThat(answers).filteredOn(status -> status == 201).hasSize(4);
        assertThat(hold(maria, "7A", key()).body()).contains("TOO_MANY_HOLDS");
        assertThat(hold(passenger("nikos"), "7A", key()).statusCode()).isEqualTo(201);
    }

    @Test
    void explainsWrongRequests() throws Exception {
        TestBrowser maria = passenger("maria");

        assertThat(maria.post("/flights/" + CODE + "/holds", "{\"seat\":\"1A\"}").body())
                .contains("IDEMPOTENCY_KEY_REQUIRED");
        assertThat(hold(maria, "99Z", key()).statusCode()).isEqualTo(400);
        assertThat(maria.post("/flights/ZZ40081310/holds", "{\"seat\":\"1A\"}", key()).statusCode()).isEqualTo(404);
        assertThat(maria.get("/flights/ZZ40081310/seats").statusCode()).isEqualTo(404);
        assertThat(new TestBrowser(port).get("/flights/" + CODE + "/seats").statusCode()).isEqualTo(401);
    }

    private TestBrowser passenger(String username) throws Exception {
        TestBrowser browser = new TestBrowser(port);
        // From the second test on the account already exists, and the sign-in still works
        String passport = "PA%07d".formatted(Math.floorMod(username.hashCode(), 10_000_000));
        browser.post("/auth/register", """
                {"email":"%s@example.com","username":"%s","fullName":"Test","password":"password1","passport":"%s"}"""
                .formatted(username, username, passport));
        assertThat(browser.post("/auth/login", "{\"login\":\"%s\",\"password\":\"password1\"}".formatted(username))
                .statusCode()).isEqualTo(200);
        // Reads the token of the new session, so requests that start together share it
        browser.get("/auth/me");
        return browser;
    }

    private static HttpResponse<String> hold(TestBrowser browser, String seat, String key) throws Exception {
        return browser.post("/flights/" + CODE + "/holds", "{\"seat\":\"" + seat + "\"}", key);
    }

    private static String seats(TestBrowser browser) throws Exception {
        return browser.get("/flights/" + CODE + "/seats").body();
    }

    private static String id(HttpResponse<String> hold) {
        return hold.body().replaceAll(".*\"holdId\":\"([^\"]+)\".*", "$1");
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }

    private static <T> List<T> allAtOnce(List<Callable<T>> calls) throws Exception {
        try (ExecutorService threads = Executors.newFixedThreadPool(calls.size())) {
            List<T> answers = new ArrayList<>();
            for (Future<T> answer : threads.invokeAll(calls)) {
                answers.add(answer.get());
            }
            return answers;
        }
    }
}
