package io.github.pdrikos21.meltemi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.stream.Stream;

import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;

import io.github.pdrikos21.meltemi.bookings.BookingNews;
import io.github.pdrikos21.meltemi.flights.Airport;
import io.github.pdrikos21.meltemi.flights.Flight;
import io.github.pdrikos21.meltemi.flights.FlightRepository;

/** Stops RabbitMQ and Redis while people book, and starts them again. Both are the real ones, in containers. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.email=recovery@meltemi.example",
        "meltemi.admin.password=temporary-1",
        "meltemi.demo.enabled=false",
        "meltemi.cache.enabled=true",
        "meltemi.messages.enabled=true",
        // The same number of attempts as always, but nobody wants to wait 21 seconds for them
        "spring.rabbitmq.listener.simple.retry.initial-interval=100ms",
        "spring.rabbitmq.listener.simple.retry.multiplier=1" })
class RecoveryTests {

    private static final GenericContainer<?> RABBIT = new GenericContainer<>("rabbitmq:4-management")
            .withEnv("RABBITMQ_DEFAULT_USER", "meltemi").withEnv("RABBITMQ_DEFAULT_PASS", "meltemi")
            .withExposedPorts(5672).waitingFor(Wait.forLogMessage(".*Server startup complete.*", 1))
            .withStartupTimeout(Duration.ofMinutes(3));
    private static final GenericContainer<?> REDIS = new GenericContainer<>("redis:8-alpine").withExposedPorts(6379);

    /** 11:00 in Athens */
    private static final String START = "2040-08-01T08:00:00Z";
    private static final String OWN_PASSWORD = "my-own-password-2";
    /** Leaves Athens at 13:00 */
    private static final String FLIGHT = "AT40080113";
    private static final String BOARD = "/airports/ATH/departures";
    private static final Duration PATIENCE = Duration.ofSeconds(60);

    @TestConfiguration
    static class MovingTime {

        @Bean
        @Primary
        TestClock testClock() {
            return new TestClock(START);
        }
    }

    @DynamicPropertySource
    static void startBoth(DynamicPropertyRegistry settings) {
        Stream.of(RABBIT, REDIS).parallel().forEach(GenericContainer::start);
        settings.add("spring.rabbitmq.host", RABBIT::getHost);
        settings.add("spring.rabbitmq.port", () -> RABBIT.getMappedPort(5672));
        settings.add("spring.data.redis.host", REDIS::getHost);
        settings.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private FlightRepository flights;

    @Autowired
    private MongoTemplate mongo;

    @Autowired
    private RabbitTemplate rabbit;

    private TestBrowser visitor;
    private TestBrowser maria;

    @BeforeEach
    void startWithOneFlightAndEverythingConnected() throws Exception {
        flights.deleteAll();
        flights.insert(Flight.schedule(Airport.ATH, Airport.SKG, LocalDateTime.parse("2040-08-01T13:00"), 55, 6_900));
        run(REDIS, "redis-cli", "flushall");
        visitor = new TestBrowser(port);
        maria = TestBrowser.passenger(port, "maria");
        await().atMost(PATIENCE).untilAsserted(() -> assertThat(visitor.get("/status").body())
                .contains("\"cache\":\"UP\"", "\"messages\":\"UP\""));
    }

    @Test
    void aBookingDoesNotNeedRabbitAndItsNewsArriveOnce() throws Exception {
        String code;
        run(RABBIT, "rabbitmqctl", "stop_app");
        try {
            code = ticket("12A");
            assertThat(visitor.get("/status").body()).contains("\"api\":\"UP\"", "\"messages\":\"DOWN\"");
            assertThat(maria.get("/notifications").body()).isEqualTo("[]");
        } finally {
            run(RABBIT, "rabbitmqctl", "start_app");
        }
        await().atMost(PATIENCE).untilAsserted(() -> assertThat(maria.get("/notifications").body())
                .contains("\"type\":\"BOOKING_CONFIRMED\"", "\"bookingCode\":\"" + code + "\"",
                        "\"destination\":\"SKG\"", "\"seat\":\"12A\"", "\"priceCents\":6900", "\"read\":false"));

        // An instance stopped before it could remember that it had sent the news, so they are sent again
        mongo.getCollection("outbox").updateMany(new Document(),
                new Document("$unset", new Document("publishedAt", "")));
        await().atMost(PATIENCE).until(() ->
                mongo.getCollection("outbox").countDocuments(new Document("publishedAt", null)) == 0);
        maria.post("/bookings/" + code + "/cancel", "", key());

        // The news of the cancellation came after the copy, and the copy left nothing behind
        await().atMost(PATIENCE).untilAsserted(() ->
                assertThat(maria.get("/notifications").body()).contains("BOOKING_CANCELLED"));
        String both = maria.get("/notifications").body();
        assertThat(both.split("\"bookingCode\"")).hasSize(3);

        // Nobody else sees them or changes them
        TestBrowser nikos = TestBrowser.passenger(port, "nikos");
        String id = both.replaceAll("^\\[\\{\"id\":\"([^\"]+)\".*", "$1");
        assertThat(nikos.get("/notifications").body()).isEqualTo("[]");
        assertThat(nikos.post("/notifications/read", "{\"ids\":[\"" + id + "\"]}").statusCode()).isEqualTo(204);
        assertThat(maria.get("/notifications").body()).isEqualTo(both);
        assertThat(maria.post("/notifications/read", "{\"ids\":[\"" + id + "\"]}").statusCode()).isEqualTo(204);
        assertThat(maria.get("/notifications").body()).containsOnlyOnce("\"read\":true")
                .containsOnlyOnce("\"read\":false");
    }

    @Test
    void newsThatAlwaysFailLeaveTheQueueForTheNextOnes() {
        rabbit.convertAndSend(BookingNews.EXCHANGE, "booking.confirmed", news(null));
        rabbit.convertAndSend(BookingNews.EXCHANGE, "booking.confirmed", news("after-the-bad-one"));

        await().atMost(PATIENCE).until(() -> mongo.getCollection("notifications")
                .countDocuments(new Document("_id", "after-the-bad-one")) == 1);
        assertThat(rabbit.receive("meltemi.notifications.failed", 20_000)).isNotNull();
    }

    @Test
    void theBoardComesFromRedisUntilAnAdministratorChangesTheDay() throws Exception {
        assertThat(visitor.get(BOARD).body()).contains(FLIGHT);

        // Behind the back of Meltemi, so only Redis can still know the flight
        flights.deleteAll();
        assertThat(visitor.get(BOARD).body()).contains(FLIGHT);

        assertThat(admin().post("/admin/flights", """
                {"origin":"ATH","destination":"HER","departure":"2040-08-01T15:00:00","durationMinutes":50,\
                "priceCents":5900}""").statusCode()).isEqualTo(201);
        assertThat(visitor.get(BOARD).body()).contains("AH40080115").doesNotContain(FLIGHT);
    }

    @Test
    void everythingWorksWhileRedisDoesNotAnswer() throws Exception {
        REDIS.getDockerClient().pauseContainerCmd(REDIS.getContainerId()).exec();
        try {
            Instant start = Instant.now();
            for (int i = 0; i < 20; i++) {
                assertThat(visitor.get(BOARD).body()).contains(FLIGHT);
                assertThat(maria.get("/destinations?from=ATH").body()).contains("\"SKG\"");
            }
            // One question waited for Redis. If each of them did, this would take more than 20 seconds
            assertThat(Duration.between(start, Instant.now())).isLessThan(Duration.ofSeconds(8));
            assertThat(hold("14A").statusCode()).isEqualTo(201);
            assertThat(visitor.get("/status").body()).contains("\"api\":\"UP\"", "\"cache\":\"DOWN\"");
        } finally {
            REDIS.getDockerClient().unpauseContainerCmd(REDIS.getContainerId()).exec();
        }
    }

    private static BookingNews news(String eventId) {
        return new BookingNews(eventId, BookingNews.Type.BOOKING_CONFIRMED, "K7MQ2X", "nobody", Airport.SKG, "1A",
                6_900, Instant.parse(START));
    }

    private static void run(GenericContainer<?> container, String... command) throws Exception {
        assertThat(container.execInContainer(command).getExitCode()).as(String.join(" ", command)).isZero();
    }

    private TestBrowser admin() throws Exception {
        TestBrowser admin = new TestBrowser(port);
        admin.post("/auth/login", "{\"login\":\"recovery@meltemi.example\",\"password\":\"temporary-1\"}");
        admin.post("/auth/change-password",
                "{\"currentPassword\":\"temporary-1\",\"newPassword\":\"%s\"}".formatted(OWN_PASSWORD));
        return admin;
    }

    private HttpResponse<String> hold(String seat) throws Exception {
        return maria.post("/flights/" + FLIGHT + "/holds", "{\"seat\":\"" + seat + "\"}", key());
    }

    /** Buys a seat for Maria and returns the booking code. */
    private String ticket(String seat) throws Exception {
        String holdId = value(hold(seat), "holdId");
        String paymentId = value(maria.post("/payments",
                "{\"holdIds\":[\"%s\"],\"cardNumber\":\"4242424242424242\"}".formatted(holdId)), "paymentId");
        return value(maria.post("/bookings", """
                {"paymentId":"%s","tickets":[{"holdId":"%s",\
                "passenger":{"fullName":"Eleni Papadaki","passport":"AB1234567"}}]}""".formatted(paymentId, holdId),
                key()), "code");
    }

    /** Reads one text value from a JSON answer. */
    private static String value(HttpResponse<String> answer, String name) {
        String found = answer.body().replaceAll(".*\"" + name + "\":\"([^\"]+)\".*", "$1");
        assertThat(found).as(answer.body()).isNotEqualTo(answer.body());
        return found;
    }

    private static String key() {
        return UUID.randomUUID().toString();
    }
}
