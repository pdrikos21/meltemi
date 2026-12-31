package io.github.pdrikos21.meltemi;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import io.github.pdrikos21.meltemi.flights.Flight;

/** What administrators do, over real HTTP and with a real MongoDB. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.email=admin@meltemi.example",
        "meltemi.admin.password=temporary-1",
        "meltemi.demo.enabled=false" })
class AdminApiTests {

    private static final String OWN_PASSWORD = "my-own-password-2";

    /** Stops the clock, so the dates of the flights are always in the future. */
    @TestConfiguration
    static class FixedTime {

        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(Instant.parse("2040-01-01T10:00:00Z"), ZoneOffset.UTC);
        }
    }

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private MongoTemplate mongo;

    private TestBrowser admin;

    @BeforeEach
    void signInAsAdmin() throws Exception {
        admin = new TestBrowser(port);
        if (login(admin, "admin@meltemi.example", OWN_PASSWORD).statusCode() != 200) {
            login(admin, "admin@meltemi.example", "temporary-1");
            replacePassword(admin, "temporary-1");
        }
    }

    @Test
    void createsAFlightWithAllSeatsFree() throws Exception {
        HttpResponse<String> created = admin.post("/admin/flights", flight("ATH", "LHR", "2040-08-13T10:30"));

        assertThat(created.statusCode()).isEqualTo(201);
        // Two hours behind Athens, after a flight of four hours
        assertThat(created.body()).contains("\"code\":\"AL40081310\"", "\"departure\":\"2040-08-13T10:30:00\"",
                "\"arrival\":\"2040-08-13T12:30:00\"", "\"availableSeats\":220", "\"bookedSeats\":0");
        assertThat(admin.get("/admin/flights").body()).contains("AL40081310");

        // Other minutes, same code
        HttpResponse<String> clash = admin.post("/admin/flights", flight("ATH", "LHR", "2040-08-13T10:45"));
        assertThat(clash.statusCode()).isEqualTo(409);
        assertThat(clash.body()).contains("FLIGHT_CODE_TAKEN");
    }

    @Test
    void namesTheFieldsThatNeedACorrection() throws Exception {
        assertInvalid(flight("ATH", "ATH", "2040-08-14T10:00"), "[\"destination\"]");
        assertInvalid(flight("ATH", "SKG", "2039-12-31T10:00"), "[\"departure\"]");
        assertInvalid(flight("ATH", "SKG", "2040-08-14T10:00").replace("14900", "0"), "[\"priceCents\"]");
        assertInvalid(flight("ATH", "SKG", "2040-08-14T10:00").replace("240", "-5"), "[\"durationMinutes\"]");
        assertInvalid(flight("ATH", "XXX", "2040-08-14T10:00"), "[]");
    }

    @Test
    void aTakenSeatLocksThePriceAndTheFlight() throws Exception {
        admin.post("/admin/flights", flight("ATH", "SKG", "2040-08-15T10:00"));
        HttpResponse<String> changed = admin.patch("/admin/flights/AT40081510/price", "{\"priceCents\":9900}");
        assertThat(changed.statusCode()).isEqualTo(200);
        assertThat(changed.body()).contains("\"priceCents\":9900");

        mongo.updateFirst(Query.query(Criteria.where("code").is("AT40081510").and("seats.number").is("12A")),
                new Update().set("seats.$.state", "HELD").set("seats.$.expiresAt", Instant.parse("2040-01-01T10:10:00Z")),
                Flight.class);

        HttpResponse<String> late = admin.patch("/admin/flights/AT40081510/price", "{\"priceCents\":100}");
        assertThat(late.statusCode()).isEqualTo(409);
        assertThat(late.body()).contains("SEATS_TAKEN");
        assertThat(admin.delete("/admin/flights/AT40081510").statusCode()).isEqualTo(409);
        assertThat(admin.get("/admin/flights").body())
                .contains("\"priceCents\":9900,\"availableSeats\":219,\"heldSeats\":1");

        // A hold that has ended locks nothing, even before the cleanup job removes it
        mongo.updateFirst(Query.query(Criteria.where("code").is("AT40081510").and("seats.number").is("12A")),
                new Update().set("seats.$.expiresAt", Instant.parse("2040-01-01T10:00:00Z")), Flight.class);
        assertThat(admin.patch("/admin/flights/AT40081510/price", "{\"priceCents\":5000}").body())
                .contains("\"priceCents\":5000,\"availableSeats\":220,\"heldSeats\":0");
    }

    @Test
    void theValueOfSoldSeatsIncludesTheirLegroom() throws Exception {
        admin.post("/admin/flights", flight("ATH", "JTR", "2040-08-15T10:00"));
        for (String seat : List.of("12A", "14A", "26F")) {
            mongo.updateFirst(Query.query(Criteria.where("code").is("AS40081510").and("seats.number").is(seat)),
                    new Update().set("seats.$.state", "BOOKED"), Flight.class);
        }

        // Three times 149 euros, and two times 18 euros for legroom
        assertThat(admin.get("/admin/flights").body())
                .contains("\"heldSeats\":0,\"bookedSeats\":3,\"soldCents\":48300");
    }

    @Test
    void anArchivedFlightDisappearsButStaysInTheDatabase() throws Exception {
        admin.post("/admin/flights", flight("ATH", "HER", "2040-08-16T10:00"));

        assertThat(admin.delete("/admin/flights/AH40081610").statusCode()).isEqualTo(204);

        assertThat(admin.get("/admin/flights").body()).doesNotContain("AH40081610");
        assertThat(mongo.exists(Query.query(Criteria.where("code").is("AH40081610")), Flight.class)).isTrue();
        assertThat(admin.delete("/admin/flights/AH40081610").statusCode()).isEqualTo(404);
        assertThat(admin.patch("/admin/flights/ZZ40081610/price", "{\"priceCents\":100}").statusCode())
                .isEqualTo(404);
    }

    @Test
    void onlyAdministratorsManageFlightsAndAccounts() throws Exception {
        TestBrowser visitor = new TestBrowser(port);
        assertThat(visitor.get("/admin/flights").statusCode()).isEqualTo(401);

        visitor.post("/auth/register", """
                {"email":"maria@example.com","username":"maria","fullName":"Maria","password":"password1",
                 "passport":"MA1234567"}""");
        login(visitor, "maria", "password1");
        assertThat(visitor.get("/admin/flights").statusCode()).isEqualTo(403);
        assertThat(visitor.post("/admin/flights", flight("ATH", "SKG", "2040-08-17T10:00")).statusCode())
                .isEqualTo(403);
        assertThat(visitor.post("/admin/users", "{\"fullName\":\"Maria\",\"email\":\"m@example.com\"}").statusCode())
                .isEqualTo(403);
        // The list of airports is for everyone, because the check of a ticket shows cities without an account
        assertThat(new TestBrowser(port).get("/airports").body()).contains(
                "{\"code\":\"SKG\",\"city\":\"Thessaloniki\",\"area\":\"GREECE\",\"latitude\":40.5197,"
                        + "\"longitude\":22.9709,\"timeZone\":\"Europe/Athens\"}");
    }

    @Test
    void aNewAdministratorStartsWithATemporaryPassword() throws Exception {
        String body = "{\"fullName\":\"Second Admin\",\"email\":\"Second@Meltemi.example\"}";
        HttpResponse<String> created = admin.post("/admin/users", body);
        assertThat(created.statusCode()).isEqualTo(201);
        String password = created.body().replaceAll(".*\"temporaryPassword\":\"([^\"]+)\".*", "$1");
        assertThat(admin.post("/admin/users", body).body()).contains("EMAIL_TAKEN");

        TestBrowser second = new TestBrowser(port);
        assertThat(login(second, "second@meltemi.example", password).statusCode()).isEqualTo(200);
        assertThat(second.get("/admin/flights").statusCode()).isEqualTo(403);
        replacePassword(second, password);
        assertThat(second.get("/admin/flights").statusCode()).isEqualTo(200);
    }

    private void assertInvalid(String json, String fields) throws Exception {
        HttpResponse<String> answer = admin.post("/admin/flights", json);
        assertThat(answer.statusCode()).isEqualTo(400);
        assertThat(answer.body()).contains("VALIDATION_FAILED", fields);
    }

    private static String flight(String origin, String destination, String departure) {
        return """
                {"origin":"%s","destination":"%s","departure":"%s","durationMinutes":240,"priceCents":14900}"""
                .formatted(origin, destination, departure);
    }

    private static HttpResponse<String> login(TestBrowser browser, String login, String password) throws Exception {
        return browser.post("/auth/login", "{\"login\":\"%s\",\"password\":\"%s\"}".formatted(login, password));
    }

    private static void replacePassword(TestBrowser browser, String temporary) throws Exception {
        HttpResponse<String> changed = browser.post("/auth/change-password",
                "{\"currentPassword\":\"%s\",\"newPassword\":\"%s\"}".formatted(temporary, OWN_PASSWORD));
        assertThat(changed.statusCode()).isEqualTo(200);
    }
}
