package io.github.pdrikos21.meltemi.accounts;

import static io.github.pdrikos21.meltemi.Together.allAtOnce;
import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import io.github.pdrikos21.meltemi.TestBrowser;
import io.github.pdrikos21.meltemi.TestcontainersConfiguration;

/** Accounts from the outside: real HTTP, real cookies and a real MongoDB. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.email=admin@meltemi.example",
        "meltemi.admin.password=temporary-1",
        "meltemi.demo.enabled=false" })
class AuthApiTests {

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private UserRepository users;

    @Test
    void aPassengerRegistersSignsInAndSignsOut() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        assertThat(browser.get("/auth/me").statusCode()).isEqualTo(401);

        HttpResponse<String> registered = browser.post("/auth/register",
                account("Maria@Example.com", "maria", "ab1234567"));
        assertThat(registered.statusCode()).isEqualTo(201);
        assertThat(registered.body()).contains("\"email\":\"maria@example.com\"", "\"role\":\"PASSENGER\"")
                .doesNotContain("AB1234567", "password1");

        assertThat(browser.post("/auth/login", login("maria", "password1")).statusCode()).isEqualTo(200);
        assertThat(browser.cookie("MELTEMI_SESSION").isHttpOnly()).isTrue();
        assertThat(browser.get("/auth/me").body()).contains("\"username\":\"maria\"");

        assertThat(browser.post("/auth/logout", "").statusCode()).isEqualTo(204);
        assertThat(browser.get("/auth/me").statusCode()).isEqualTo(401);
        // The email works as well as the username
        assertThat(browser.post("/auth/login", login("MARIA@example.com", "password1")).statusCode()).isEqualTo(200);
    }

    @Test
    void nobodyCanRegisterAsAdministrator() throws Exception {
        String body = account("sneaky@example.com", "sneaky", "SN1234567").replace("{", "{\"role\":\"ADMIN\",");

        new TestBrowser(port).post("/auth/register", body);

        assertThat(users.findByEmailOrUsername("sneaky", "sneaky").map(UserAccount::role))
                .hasValue(Role.PASSENGER);
    }

    @Test
    void namesTheFieldsThatNeedACorrection() throws Exception {
        TestBrowser browser = new TestBrowser(port);

        HttpResponse<String> wrongFormat = browser.post("/auth/register", account("no-email", "x", "123"));
        assertThat(wrongFormat.statusCode()).isEqualTo(400);
        assertThat(wrongFormat.body()).contains("[\"email\",\"passport\",\"username\"]");

        HttpResponse<String> noDigit = browser.post("/auth/register",
                account("digit@example.com", "digit", "DG1234567").replace("password1", "password"));
        assertThat(noDigit.statusCode()).isEqualTo(400);
        assertThat(noDigit.body()).contains("[\"password\"]");
    }

    @Test
    void emailUsernameAndPassportAreUnique() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        browser.post("/auth/register", account("nikos@example.com", "nikos", "NI1234567"));

        assertThat(browser.post("/auth/register", account("nikos@example.com", "nikos2", "NI7654321")).body())
                .contains("EMAIL_TAKEN");
        assertThat(browser.post("/auth/register", account("nikos2@example.com", "Nikos", "NI7654321")).body())
                .contains("USERNAME_TAKEN");
        assertThat(browser.post("/auth/register", account("nikos2@example.com", "nikos2", "NI1234567")).body())
                .contains("PASSPORT_TAKEN");
    }

    @Test
    void onlyOneOfManySimultaneousRegistrationsWins() throws Exception {
        List<Callable<Integer>> attempts = List.of(1, 2, 3, 4, 5, 6, 7, 8).stream()
                .<Callable<Integer>>map(i -> () -> new TestBrowser(port)
                        .post("/auth/register", account("race@example.com", "race" + i, "RC000000" + i)).statusCode())
                .toList();

        try (ExecutorService threads = Executors.newFixedThreadPool(attempts.size())) {
            int created = 0;
            int conflicts = 0;
            for (Future<Integer> answer : threads.invokeAll(attempts)) {
                switch (answer.get()) {
                    case 201 -> created++;
                    case 409 -> conflicts++;
                    default -> throw new AssertionError("Unexpected status " + answer.get());
                }
            }
            assertThat(created).isEqualTo(1);
            assertThat(conflicts).isEqualTo(7);
        }
    }

    @Test
    void aWrongPasswordAndAnUnknownAccountGiveTheSameAnswer() throws Exception {
        TestBrowser browser = new TestBrowser(port);
        browser.post("/auth/register", account("eleni@example.com", "eleni", "EL1234567"));

        HttpResponse<String> wrongPassword = browser.post("/auth/login", login("eleni", "password2"));
        HttpResponse<String> unknown = browser.post("/auth/login", login("nobody", "password2"));

        assertThat(wrongPassword.statusCode()).isEqualTo(401);
        assertThat(unknown.statusCode()).isEqualTo(401);
        assertThat(unknown.body()).isEqualTo(wrongPassword.body());
    }

    @Test
    void oneAddressCannotTryACommonPasswordOnEverybody() throws Exception {
        TestBrowser guesser = new TestBrowser(port);
        guesser.get("/status");
        List<Callable<Integer>> attempts = new ArrayList<>();
        for (int i = 0; i < AttemptLimiter.MAX_FROM_ONE_ADDRESS; i++) {
            String somebody = "somebody" + i;
            attempts.add(() -> guesser.postFrom("203.0.113.9", "/auth/login", login(somebody, "password1"))
                    .statusCode());
        }
        assertThat(allAtOnce(attempts)).containsOnly(401);

        assertThat(guesser.postFrom("203.0.113.9", "/auth/login", login("one-more", "password1")).statusCode())
                .isEqualTo(429);
        assertThat(guesser.postFrom("203.0.113.10", "/auth/login", login("one-more", "password1")).statusCode())
                .isEqualTo(401);
    }

    @Test
    void refusesARequestWithoutTheCsrfToken() throws Exception {
        HttpResponse<String> answer = new TestBrowser(port).postWithoutToken("/auth/login", login("a", "b"));

        assertThat(answer.statusCode()).isEqualTo(403);
    }

    @Test
    void anAdministratorMustReplaceTheTemporaryPasswordFirst() throws Exception {
        TestBrowser office = new TestBrowser(port);
        TestBrowser phone = new TestBrowser(port);
        assertThat(office.post("/auth/login", login("admin@meltemi.example", "temporary-1")).body())
                .contains("\"mustChangePassword\":true");
        phone.post("/auth/login", login("admin@meltemi.example", "temporary-1"));
        assertThat(office.get("/admin/anything").statusCode()).isEqualTo(403);

        HttpResponse<String> changed = office.post("/auth/change-password",
                "{\"currentPassword\":\"temporary-1\",\"newPassword\":\"my-own-password-2\"}");

        assertThat(changed.statusCode()).isEqualTo(200);
        // Past the security check now; the page itself does not exist
        assertThat(office.get("/admin/anything").statusCode()).isEqualTo(404);
        // Every other device is signed out and the temporary password is gone
        assertThat(phone.get("/auth/me").statusCode()).isEqualTo(401);
        assertThat(phone.post("/auth/login", login("admin@meltemi.example", "temporary-1")).statusCode())
                .isEqualTo(401);
    }

    private static String account(String email, String username, String passport) {
        return """
                {"email":"%s","username":"%s","fullName":"Test Passenger","password":"password1","passport":"%s"}"""
                .formatted(email, username, passport);
    }

    private static String login(String login, String password) {
        return "{\"login\":\"%s\",\"password\":\"%s\"}".formatted(login, password);
    }
}
