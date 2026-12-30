package io.github.pdrikos21.meltemi.bookings;

import static io.github.pdrikos21.meltemi.Together.allAtOnce;
import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;

import io.github.pdrikos21.meltemi.TestBrowser;
import io.github.pdrikos21.meltemi.TestClock;
import io.github.pdrikos21.meltemi.TestcontainersConfiguration;
import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;
import io.github.pdrikos21.meltemi.flights.Seat;
import io.github.pdrikos21.meltemi.payments.Payment;
import io.github.pdrikos21.meltemi.payments.PaymentStatus;

/** The way from a hold to a ticket, over real HTTP and with real transactions. */
@Import(TestcontainersConfiguration.class)
@ExtendWith(OutputCaptureExtension.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.password=",
        "meltemi.demo.enabled=false" })
class BookingApiTests {

    private static final String FLIGHT = "/flights/AT40081310";
    private static final String GOOD_CARD = "4242424242424242";
    private static final String DECLINED_CARD = "4000000000000002";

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
    private BookingRepository bookings;

    @Autowired
    private MongoTemplate mongo;

    @Autowired
    private TestClock clock;

    @BeforeEach
    void startWithAnEmptyFlight() {
        flights.deleteAll();
        bookings.deleteAll();
        mongo.remove(new Query(), OutboxEvent.class);
        mongo.remove(new Query(), Payment.class);
        flights.insert(Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.of(2040, 8, 13, 10, 0), 55, 6_900));
    }

    @Test
    void aPaidHoldBecomesATicket(CapturedOutput output) throws Exception {
        TestBrowser maria = passenger("maria");
        String hold = hold(maria, "12A");
        HttpResponse<String> paid = pay(maria, hold, "4242 4242 4242 4242");
        assertThat(paid.statusCode()).isEqualTo(201);
        assertThat(paid.body()).contains("\"cardLast4\":\"4242\",\"amountCents\":6900");

        HttpResponse<String> booked = book(maria, hold, value(paid, "paymentId"), key());

        assertThat(booked.statusCode()).isEqualTo(201);
        assertThat(booked.body()).contains("\"status\":\"CONFIRMED\"", "\"seat\":\"12A\"", "\"priceCents\":6900",
                "\"departure\":\"2040-08-13T10:00:00\"", "\"passenger\":\"Eleni Papadaki\"",
                "\"passportEnding\":\"567\"").doesNotContain("AB1234567", "test_");
        String ticket = "/bookings/" + value(booked, "code");
        assertThat(maria.get(ticket).body()).isEqualTo(booked.body());
        // Somebody else cannot even learn that the code exists
        assertThat(passenger("nikos").get(ticket).statusCode()).isEqualTo(404);
        assertThat(maria.get(FLIGHT + "/seats").body())
                .contains("{\"number\":\"12A\",\"status\":\"BOOKED\"}", "\"myHolds\":[]");
        assertThat(mongo.findAll(OutboxEvent.class)).hasSize(1);

        // The card number is nowhere: not in any collection and not in the log
        for (String collection : mongo.getCollectionNames()) {
            for (Document document : mongo.getCollection(collection).find()) {
                assertThat(document.toString()).doesNotContain(GOOD_CARD);
            }
        }
        assertThat(output.getAll()).doesNotContain(GOOD_CARD);
    }

    @Test
    void aRepeatedConfirmationReturnsTheSameTicket() throws Exception {
        TestBrowser maria = passenger("maria");
        String hold = hold(maria, "2B");
        String payment = value(pay(maria, hold, GOOD_CARD), "paymentId");
        String key = key();

        // The same click arrives eight times at the same moment
        List<String> tickets = allAtOnce(Collections.nCopies(8, () -> book(maria, hold, payment, key).body()));

        assertThat(tickets.getFirst()).contains("\"seat\":\"2B\"");
        assertThat(tickets).allMatch(tickets.getFirst()::equals);
        assertThat(book(maria, hold, payment, key).body()).isEqualTo(tickets.getFirst());
        assertThat(bookings.count()).isEqualTo(1L);
        assertThat(mongo.findAll(OutboxEvent.class)).hasSize(1);

        assertThat(book(maria, hold, "test_other", key).body()).contains("IDEMPOTENCY_KEY_REUSED");
        assertThat(book(maria, hold, payment, key()).body()).contains("ALREADY_BOOKED");
        assertThat(mongo.findAll(Payment.class)).extracting(Payment::status).containsExactly(PaymentStatus.CAPTURED);
    }

    @Test
    void aDeclinedCardCanBeReplaced() throws Exception {
        TestBrowser maria = passenger("maria");
        String hold = hold(maria, "3C");

        HttpResponse<String> unknown = pay(maria, hold, "5555666677778888");
        assertThat(unknown.statusCode()).isEqualTo(400);
        assertThat(unknown.body()).contains("TEST_CARD_REQUIRED", "cardNumber").doesNotContain("5555666677778888");
        HttpResponse<String> declined = pay(maria, hold, DECLINED_CARD);
        assertThat(declined.statusCode()).isEqualTo(402);
        assertThat(declined.body()).contains("CARD_DECLINED");

        String payment = value(pay(maria, hold, GOOD_CARD), "paymentId");
        assertThat(book(maria, hold, payment, key()).statusCode()).isEqualTo(201);
        assertThat(pay(passenger("nikos"), hold, GOOD_CARD).body()).contains("HOLD_ENDED");
    }

    @Test
    void aFailedConfirmationLeavesNothingBehind() throws Exception {
        TestBrowser maria = passenger("maria");
        String first = hold(maria, "4A");
        String second = hold(maria, "4B");
        String payment = value(pay(maria, first, GOOD_CARD), "paymentId");

        // The seat is sold first and then the payment turns out to be wrong, so the sale must disappear
        HttpResponse<String> wrong = book(maria, second, payment, key());
        assertThat(wrong.statusCode()).isEqualTo(409);
        assertThat(wrong.body()).contains("PAYMENT_NOT_VALID");
        assertThat(maria.get(FLIGHT + "/seats").body()).contains("{\"number\":\"4B\",\"status\":\"MINE\"}");
        assertThat(bookings.count()).isEqualTo(0L);

        // The payment itself is untouched and still works for its own seat
        assertThat(book(maria, first, payment, key()).statusCode()).isEqualTo(201);
    }

    @Test
    void aLateConfirmationGivesTheMoneyBack() throws Exception {
        TestBrowser maria = passenger("maria");
        TestBrowser nikos = passenger("nikos");
        String hold = hold(maria, "5D");
        String payment = value(pay(maria, hold, GOOD_CARD), "paymentId");
        clock.forward(Duration.ofMinutes(10));
        hold(nikos, "5D");

        HttpResponse<String> late = book(maria, hold, payment, key());

        assertThat(late.statusCode()).isEqualTo(409);
        assertThat(late.body()).contains("HOLD_ENDED");
        assertThat(mongo.findAll(Payment.class)).extracting(Payment::status).containsExactly(PaymentStatus.VOIDED);
        assertThat(nikos.get(FLIGHT + "/seats").body()).contains("{\"number\":\"5D\",\"status\":\"MINE\"}");
    }

    @Test
    void theWholeFlightIsSoldAtOnce() throws Exception {
        List<String> seats = flights.findByCode("AT40081310").orElseThrow().seats().stream().map(Seat::number).toList();
        List<Callable<List<Callable<Integer>>>> passengers = new ArrayList<>();
        // 55 passengers with four seats each
        for (int i = 0; i < seats.size(); i += 4) {
            List<String> mine = seats.subList(i, i + 4);
            String username = "traveller" + i;
            passengers.add(() -> {
                TestBrowser browser = passenger(username);
                List<Callable<Integer>> confirmations = new ArrayList<>();
                for (String seat : mine) {
                    String hold = hold(browser, seat);
                    String payment = value(pay(browser, hold, GOOD_CARD), "paymentId");
                    confirmations.add(() -> book(browser, hold, payment, key()).statusCode());
                }
                return confirmations;
            });
        }
        List<Callable<Integer>> confirmations = allAtOnce(passengers).stream().flatMap(List::stream).toList();

        List<Integer> answers = allAtOnce(confirmations);

        assertThat(answers).hasSize(220).containsOnly(201);
        assertThat(bookings.findAll().stream().map(Booking::seat).distinct().count()).isEqualTo(220L);
        TestBrowser maria = passenger("maria");
        assertThat(maria.get(FLIGHT + "/seats").body()).contains("\"availableSeats\":0");
        assertThat(maria.get("/flights?from=ATH&to=SKG&date=2040-08-13").body()).isEqualTo("[]");
    }

    private TestBrowser passenger(String username) throws Exception {
        return TestBrowser.passenger(port, username);
    }

    private static String hold(TestBrowser browser, String seat) throws Exception {
        return value(browser.post(FLIGHT + "/holds", "{\"seat\":\"" + seat + "\"}", key()), "holdId");
    }

    private static HttpResponse<String> pay(TestBrowser browser, String hold, String card) throws Exception {
        return browser.post("/payments", "{\"holdId\":\"%s\",\"cardNumber\":\"%s\"}".formatted(hold, card));
    }

    private static HttpResponse<String> book(TestBrowser browser, String hold, String payment, String key)
            throws Exception {
        return browser.post("/bookings", """
                {"holdId":"%s","paymentId":"%s","passenger":{"fullName":"Eleni Papadaki","passport":"ab1234567"}}"""
                .formatted(hold, payment), key);
    }

    /** Reads one text value from a JSON answer. */
    private static String value(HttpResponse<String> answer, String name) {
        String found = answer.body().replaceAll(".*\"" + name + "\":\"([^\"]+)\".*", "$1");
        if (found.equals(answer.body())) {
            throw new IllegalStateException("No " + name + " in " + answer.body());
        }
        return found;
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }
}
