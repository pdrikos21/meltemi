package io.github.pdrikos21.meltemi.flights;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;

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

import io.github.pdrikos21.meltemi.TestBrowser;
import io.github.pdrikos21.meltemi.TestcontainersConfiguration;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.password=",
        "meltemi.demo.enabled=false" })
class SearchApiTests {

    /** It is 11:00 in Athens on 13 August 2040. */
    @TestConfiguration
    static class FixedTime {

        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(Instant.parse("2040-08-13T08:00:00Z"), ZoneOffset.UTC);
        }
    }

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private MongoTemplate mongo;

    private TestBrowser passenger;

    @BeforeEach
    void signInWithAnEmptyTimetable() throws Exception {
        flights.deleteAll();
        passenger = new TestBrowser(port);
        // The second time the account already exists, and the sign-in still works
        passenger.post("/auth/register", """
                {"email":"maria@example.com","username":"maria","fullName":"Maria","password":"password1",
                 "passport":"MA1234567"}""");
        assertThat(passenger.post("/auth/login", "{\"login\":\"maria\",\"password\":\"password1\"}").statusCode())
                .isEqualTo(200);
    }

    @Test
    void findsTheFlightsOfOneRouteAndOneLocalDay() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T23:30");
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T12:00");
        // Already departed
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T10:00");
        // Still 13 August in UTC, but already the next day in Athens
        schedule(Airport.ATH, Airport.SKG, "2040-08-14T01:00");
        // The other direction
        schedule(Airport.SKG, Airport.ATH, "2040-08-13T15:00");

        assertThat(codes("ATH", "SKG", "2040-08-13")).containsExactly("AT40081312", "AT40081323");
        assertThat(codes("ATH", "SKG", "2040-08-14")).containsExactly("AT40081401");
        assertThat(codes("ATH", "SKG", "2040-08-15")).isEmpty();
    }

    @Test
    void showsWhatAPassengerNeedsToChoose() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T12:00");
        setSeats("AT40081312", "seats.0.state", SeatState.BOOKED);

        assertThat(search("ATH", "SKG", "2040-08-13").body()).isEqualTo("""
                [{"code":"AT40081312","origin":"ATH","destination":"SKG","departure":"2040-08-13T12:00:00",\
                "arrival":"2040-08-13T12:55:00","durationMinutes":55,"priceCents":6900,"lowestPriceCents":6900,\
                "availableSeats":219}]""");
    }

    @Test
    void hidesFullAndArchivedFlights() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T12:00");
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T14:00");
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T16:00");
        setSeats("AT40081312", "seats.$[].state", SeatState.BOOKED);
        mongo.updateFirst(byCode("AT40081314"), new Update().set("archivedAt", Instant.EPOCH), Flight.class);

        assertThat(codes("ATH", "SKG", "2040-08-13")).containsExactly("AT40081316");
    }

    @Test
    void showsTheLowestPriceOfEachDay() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T12:00");
        // Cheaper, but nobody can buy it: one has departed and one is full
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T10:00", 1_000);
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T14:00", 1_000);
        setSeats("AT40081314", "seats.$[].state", SeatState.BOOKED);
        // Still 14 August in UTC, but already the next day in Athens
        schedule(Airport.ATH, Airport.SKG, "2040-08-15T01:00", 8_900);
        schedule(Airport.ATH, Airport.SKG, "2040-08-15T18:00", 5_900);
        // After the days that we ask for
        schedule(Airport.ATH, Airport.SKG, "2040-08-16T00:00", 1_000);

        assertThat(passenger.get("/flights/days?from=ATH&to=SKG&start=2040-08-13&days=3").body()).isEqualTo("""
                [{"date":"2040-08-13","lowestPriceCents":6900},{"date":"2040-08-14","lowestPriceCents":null},\
                {"date":"2040-08-15","lowestPriceCents":5900}]""");
    }

    @Test
    void neverShowsAPriceThatNoFreeSeatHas() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-13T12:00");
        flights.insert(Flight.schedule(Airport.ATH, Airport.SYD, LocalDateTime.parse("2040-08-13T12:00"), 1_090,
                70_900));
        // Only 14C and 13A are left, and both have more legroom
        setSeats("AT40081312", "seats.$[].state", SeatState.BOOKED);
        setSeats("AT40081312", "seats.80.state", SeatState.AVAILABLE);
        setSeats("AS40081312", "seats.$[].state", SeatState.BOOKED);
        setSeats("AS40081312", "seats.96.state", SeatState.AVAILABLE);

        assertThat(search("ATH", "SKG", "2040-08-13").body())
                .contains("\"priceCents\":6900,\"lowestPriceCents\":8700,\"availableSeats\":1");
        assertThat(passenger.get("/flights/days?from=ATH&to=SKG&start=2040-08-13&days=1").body())
                .contains("\"lowestPriceCents\":8700");
        assertThat(passenger.get("/destinations?from=ATH").body()).contains(
                "{\"airport\":\"SKG\",\"lowestPriceCents\":8700", "{\"airport\":\"SYD\",\"lowestPriceCents\":75400");
    }

    @Test
    void showsWhereAPassengerCanGo() throws Exception {
        schedule(Airport.ATH, Airport.SKG, "2040-08-14T12:00", 6_900);
        schedule(Airport.ATH, Airport.SKG, "2040-08-15T12:00", 5_900);
        schedule(Airport.ATH, Airport.SKG, "2040-08-16T12:00", 5_900);
        schedule(Airport.ATH, Airport.JTR, "2040-08-14T12:00", 4_900);
        // Full, departed, too far away and from another city
        schedule(Airport.ATH, Airport.RHO, "2040-08-14T12:00");
        setSeats("AR40081412", "seats.$[].state", SeatState.BOOKED);
        schedule(Airport.ATH, Airport.HER, "2040-08-13T10:00");
        schedule(Airport.ATH, Airport.LCA, "2040-10-13T12:00");
        schedule(Airport.SKG, Airport.CHQ, "2040-08-14T12:00");

        assertThat(passenger.get("/destinations?from=ATH").body()).isEqualTo("""
                [{"airport":"JTR","lowestPriceCents":4900,"date":"2040-08-14","durationMinutes":55},\
                {"airport":"SKG","lowestPriceCents":5900,"date":"2040-08-15","durationMinutes":55}]""");
        assertThat(passenger.get("/destinations?from=FCO").body()).isEqualTo("[]");
    }

    @Test
    void namesTheWrongParameter() throws Exception {
        assertWrong("/flights?from=ATH&to=ATH&date=2040-08-13", "to");
        assertWrong("/flights?from=XXX&to=SKG&date=2040-08-13", "from");
        assertWrong("/flights?from=ATH&to=SKG&date=13-08-2040", "date");
        assertWrong("/flights?from=ATH&to=SKG", "date");
        assertWrong("/destinations?from=XXX", "from");
        assertWrong("/flights/days?from=ATH&to=ATH&start=2040-08-13&days=5", "to");
        assertWrong("/flights/days?from=ATH&to=SKG&start=2040-08-13&days=0", "days");
        assertWrong("/flights/days?from=ATH&to=SKG&start=2040-08-13&days=32", "days");
    }

    @Test
    void needsAnAccount() throws Exception {
        assertThat(new TestBrowser(port).get("/flights?from=ATH&to=SKG&date=2040-08-13").statusCode()).isEqualTo(401);
    }

    private void schedule(Airport origin, Airport destination, String departure) {
        schedule(origin, destination, departure, 6_900);
    }

    private void schedule(Airport origin, Airport destination, String departure, long priceCents) {
        flights.insert(Flight.schedule(origin, destination, LocalDateTime.parse(departure), 55, priceCents));
    }

    private void setSeats(String code, String path, SeatState state) {
        mongo.updateFirst(byCode(code), new Update().set(path, state), Flight.class);
    }

    private static Query byCode(String code) {
        return Query.query(Criteria.where("code").is(code));
    }

    private HttpResponse<String> search(String from, String to, String date) throws Exception {
        HttpResponse<String> answer = passenger.get("/flights?from=%s&to=%s&date=%s".formatted(from, to, date));
        assertThat(answer.statusCode()).isEqualTo(200);
        return answer;
    }

    private List<String> codes(String from, String to, String date) throws Exception {
        return Pattern.compile("(?<=\"code\":\")[A-Z0-9]+").matcher(search(from, to, date).body())
                .results().map(MatchResult::group).toList();
    }

    private void assertWrong(String path, String field) throws Exception {
        HttpResponse<String> answer = passenger.get(path);
        assertThat(answer.statusCode()).isEqualTo(400);
        assertThat(answer.body()).contains("VALIDATION_FAILED", "[\"" + field + "\"]");
    }
}
