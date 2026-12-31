package io.github.pdrikos21.meltemi.bookings;

import static io.github.pdrikos21.meltemi.Together.allAtOnce;
import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.stream.IntStream;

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

/** The way of a ticket from the check-in to the seat, over real HTTP and with a real MongoDB. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.email=admin@meltemi.example",
        "meltemi.admin.password=temporary-1",
        "meltemi.demo.enabled=false" })
class GateApiTests {

    private static final String OWN_PASSWORD = "my-own-password-2";

    /** Leaves Athens at 13:00, which is 10:00 in UTC. The boarding lasts from 09:20 to 09:45 */
    private static final String FLIGHT = "AT40080113";
    private static final String TWO_HOURS_BEFORE = "2040-08-01T08:00:00Z";
    private static final String BOARDING = "2040-08-01T09:20:00Z";
    private static final String GATE_CLOSED = "2040-08-01T09:45:00Z";

    @TestConfiguration
    static class MovingTime {

        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock(TWO_HOURS_BEFORE);
        }
    }

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private BookingRepository bookings;

    @Autowired
    private TestClock clock;

    private TestBrowser gate;
    private TestBrowser maria;

    @BeforeEach
    void startTwoHoursBeforeTheDeparture() throws Exception {
        clock.set(TWO_HOURS_BEFORE);
        flights.deleteAll();
        bookings.deleteAll();
        schedule(Airport.SKG, "2040-08-01T13:00");
        maria = TestBrowser.passenger(port, "maria");
        gate = new TestBrowser(port);
        if (login(gate, OWN_PASSWORD).statusCode() != 200) {
            login(gate, "temporary-1");
            gate.post("/auth/change-password",
                    "{\"currentPassword\":\"temporary-1\",\"newPassword\":\"%s\"}".formatted(OWN_PASSWORD));
        }
    }

    @Test
    void aTicketPassesTheGateOnce() throws Exception {
        String code = ticket("10A");
        ticket("9A");
        String token = token(code);
        clock.set(BOARDING);
        assertThat(scan(token, "scan-0")).contains("\"result\":\"NOT_CHECKED_IN\"", "\"boardedAt\":null");
        assertThat(checkIn(code).statusCode()).isEqualTo(200);

        // Eight copies of the ticket at eight gates, all at the same moment
        List<Callable<String>> scans = IntStream.rangeClosed(1, 8)
                .<Callable<String>>mapToObj(number -> () -> scan(token, "scan-" + number)).toList();
        List<String> answers = allAtOnce(scans);

        assertThat(answers).filteredOn(answer -> answer.contains("\"result\":\"BOARDED\"")).hasSize(1);
        assertThat(answers).filteredOn(answer -> answer.contains("\"result\":\"ALREADY_BOARDED\"")).hasSize(7);
        assertThat(answers).allMatch(answer -> answer.contains("\"boardedAt\":\"2040-08-01T12:20:00\""));

        // The gate that lost its answer asks again and still lets the passenger through
        int winner = IntStream.rangeClosed(1, 8)
                .filter(number -> answers.get(number - 1).contains("\"result\":\"BOARDED\"")).findFirst().orElseThrow();
        assertThat(scan(token, "scan-" + winner)).isEqualTo(answers.get(winner - 1));

        assertThat(gate.get("/admin/flights/" + FLIGHT + "/passengers").body()).isEqualTo("""
                [{"seat":"9A","passenger":"Eleni Papadaki","checkedIn":false,"boarded":false},\
                {"seat":"10A","passenger":"Eleni Papadaki","checkedIn":true,"boarded":true}]""");
        assertThat(new TestBrowser(port).get("/boarding/" + token).body()).contains("\"result\":\"BOARDED\"");
        assertThat(cancel(code).body()).contains("ALREADY_BOARDED");
        assertThat(maria.get("/bookings/" + code).body())
                .contains("\"status\":\"CONFIRMED\"", "\"boarded\":true", "\"canCancel\":false");
    }

    @Test
    void aTicketIsUsedOrCancelledButNeverBoth() throws Exception {
        for (String seat : List.of("1A", "1B", "1C", "1D", "1E", "1F")) {
            String code = ticket(seat);
            String token = token(code);
            checkIn(code);
            clock.set(BOARDING);

            List<String> answers = allAtOnce(List.of(() -> cancel(code).body(), () -> scan(token, "scan-" + seat)));

            boolean cancelled = answers.getFirst().contains("\"status\":\"CANCELLED\"");
            assertThat(answers.getLast()).contains(cancelled ? "\"result\":\"CANCELLED\"" : "\"result\":\"BOARDED\"");
            assertThat(answers.getFirst()).contains(cancelled ? "\"boarded\":false" : "ALREADY_BOARDED");
            assertThat(bookings.findByCode(code).orElseThrow().boardedAt() == null).isEqualTo(cancelled);
            // The next ticket can only be bought before the end of the sale
            clock.set(TWO_HOURS_BEFORE);
        }
    }

    @Test
    void theGateSaysWhyATicketMayNotPass() throws Exception {
        schedule(Airport.HER, "2040-08-01T13:00");
        String code = ticket("2A");
        String token = token(code);
        checkIn(code);

        assertThat(scan(token, "early")).contains("\"result\":\"BOARDING_NOT_OPEN\"");
        clock.set(BOARDING);
        assertThat(gate.post("/admin/flights/AH40080113/boarding", body(token, "wrong")).body())
                .contains("\"result\":\"WRONG_FLIGHT\"", "\"flightCode\":\"" + FLIGHT + "\"");
        assertThat(scan("no-such-ticket", "unknown")).contains("TICKET_UNKNOWN");
        assertThat(scan("", "empty")).contains("VALIDATION_FAILED", "[\"ticket\"]");
        assertThat(maria.post("/admin/flights/" + FLIGHT + "/boarding", body(token, "me")).statusCode())
                .isEqualTo(403);
        assertThat(maria.get("/admin/flights/" + FLIGHT + "/passengers").statusCode()).isEqualTo(403);

        clock.set(GATE_CLOSED);
        assertThat(scan(token, "late")).contains("\"result\":\"GATE_CLOSED\"");
        assertThat(cancel(code).body()).contains("GATE_CLOSED");

        // Somebody can also type the booking code, in small letters
        clock.set(BOARDING);
        assertThat(scan(code.toLowerCase(), "typed")).contains("\"result\":\"BOARDED\"", "\"seat\":\"2A\"");
    }

    @Test
    void theCheckInIsOpenFromOneDayBeforeUntilTheGateCloses() throws Exception {
        clock.set("2040-07-31T09:59:00Z");
        String code = ticket("3A");
        assertThat(checkIn(code).body()).contains("CHECK_IN_NOT_OPEN");
        assertThat(maria.get("/bookings/" + code).body()).contains("\"checkedIn\":false", "\"canCheckIn\":false");

        clock.set("2040-07-31T10:00:00Z");
        assertThat(maria.get("/bookings/" + code).body()).contains("\"canCheckIn\":true");
        assertThat(TestBrowser.passenger(port, "nikos").post("/bookings/" + code + "/check-in", "").statusCode())
                .isEqualTo(404);
        assertThat(checkIn(code).body()).contains("\"checkedIn\":true", "\"canCheckIn\":false", "\"canCancel\":true");
        // Twice is the same as once
        assertThat(checkIn(code).statusCode()).isEqualTo(200);

        String late = ticket("3B");
        clock.set(GATE_CLOSED);
        assertThat(checkIn(late).body()).contains("GATE_CLOSED");
    }

    @Test
    void theSaleEndsBeforeTheBoarding() throws Exception {
        String search = "/flights?from=ATH&to=SKG&date=2040-08-01";
        clock.set("2040-08-01T09:14:59Z");
        assertThat(maria.get(search).body()).contains(FLIGHT);
        assertThat(hold("4A").statusCode()).isEqualTo(201);

        // 45 minutes before the departure
        clock.set("2040-08-01T09:15:00Z");
        assertThat(maria.get(search).body()).isEqualTo("[]");
        assertThat(maria.get("/destinations?from=ATH").body()).isEqualTo("[]");
        assertThat(maria.get("/flights/" + FLIGHT + "/seats").statusCode()).isEqualTo(404);
        assertThat(hold("4B").body()).contains("FLIGHT_NOT_FOUND");
    }

    @Test
    void aDelayKeepsTheTicketGood() throws Exception {
        String code = ticket("5A");
        String token = token(code);
        checkIn(code);
        gate.put("/admin/flights/" + FLIGHT + "/operations", "{\"delayMinutes\":60}");

        // The timetable says that the flight leaves now, but it leaves in an hour
        clock.set("2040-08-01T10:00:00Z");
        assertThat(new TestBrowser(port).get("/boarding/" + token).body()).contains("\"result\":\"VALID\"");
        assertThat(maria.get("/bookings/" + code).body()).contains("\"canCancel\":true");
        clock.set("2040-08-01T10:20:00Z");
        assertThat(scan(token, "scan")).contains("\"result\":\"BOARDED\"");
    }

    @Test
    void theReportCountsSalesAndRefunds() throws Exception {
        assertThat(gate.get("/admin/reports").body()).isEqualTo("""
                {"sold":{"count":0,"cents":0},"refunded":{"count":0,"cents":0},\
                "upcoming":{"flights":1,"seats":220,"booked":0,"held":0}}""");

        cancel(ticket("1A"));
        ticket("1B");
        // Behind an exit, so it costs 18 euros more
        cancel(ticket("14A"));
        hold("2A");

        assertThat(gate.get("/admin/reports").body()).isEqualTo("""
                {"sold":{"count":3,"cents":22500},"refunded":{"count":2,"cents":15600},\
                "upcoming":{"flights":1,"seats":220,"booked":1,"held":1}}""");
        assertThat(maria.get("/admin/reports").statusCode()).isEqualTo(403);
    }

    private void schedule(Airport destination, String departure) {
        Flight flight = Flight.schedule(Airport.ATH, destination, LocalDateTime.parse(departure), 55, 6_900);
        // Decided by an administrator, so the test does not depend on which flights are late
        flights.insert(new Flight(null, flight.code(), flight.origin(), destination, flight.departureAt(),
                flight.durationMinutes(), flight.priceCents(), flight.seats(), null, null, 0));
    }

    private String scan(String ticket, String scanId) throws Exception {
        return gate.post("/admin/flights/" + FLIGHT + "/boarding", body(ticket, scanId)).body();
    }

    private static String body(String ticket, String scanId) {
        return "{\"ticket\":\"%s\",\"scanId\":\"%s\"}".formatted(ticket, scanId);
    }

    private HttpResponse<String> checkIn(String code) throws Exception {
        return maria.post("/bookings/" + code + "/check-in", "");
    }

    private HttpResponse<String> cancel(String code) throws Exception {
        return maria.post("/bookings/" + code + "/cancel", "", UUID.randomUUID().toString());
    }

    private HttpResponse<String> hold(String seat) throws Exception {
        return maria.post("/flights/" + FLIGHT + "/holds", "{\"seat\":\"" + seat + "\"}",
                UUID.randomUUID().toString());
    }

    /** Buys a seat for Maria and returns the booking code. */
    private String ticket(String seat) throws Exception {
        String holdId = value(hold(seat), "holdId");
        String paymentId = value(maria.post("/payments",
                "{\"holdIds\":[\"%s\"],\"cardNumber\":\"4242424242424242\"}".formatted(holdId)), "paymentId");
        return value(maria.post("/bookings", """
                {"paymentId":"%s","tickets":[{"holdId":"%s",\
                "passenger":{"fullName":"Eleni Papadaki","passport":"AB1234567"}}]}""".formatted(paymentId, holdId),
                UUID.randomUUID().toString()), "code");
    }

    private String token(String code) throws Exception {
        return value(maria.get("/bookings/" + code), "boardingToken");
    }

    /** Reads one text value from a JSON answer. */
    private static String value(HttpResponse<String> answer, String name) {
        String found = answer.body().replaceAll(".*\"" + name + "\":\"([^\"]+)\".*", "$1");
        assertThat(found).as(answer.body()).isNotEqualTo(answer.body());
        return found;
    }

    private static HttpResponse<String> login(TestBrowser browser, String password) throws Exception {
        return browser.post("/auth/login",
                "{\"login\":\"admin@meltemi.example\",\"password\":\"%s\"}".formatted(password));
    }
}
