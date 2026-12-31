package io.github.pdrikos21.meltemi.accounts;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

import io.github.pdrikos21.meltemi.TestBrowser;
import io.github.pdrikos21.meltemi.TestcontainersConfiguration;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.password=",
        "meltemi.demo.enabled=false" })
class DeactivationApiTests {

    /** Stops the clock, so no test can run into the next quarter of an hour. */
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
    private UserRepository users;

    @Test
    void closesTheAccountEverywhereAndOpensItAgainOnce() throws Exception {
        TestBrowser laptop = signedIn("maria", "MA1234567");
        TestBrowser phone = new TestBrowser(port);
        login(phone, "maria", "password1");
        String idBefore = users.findByPassport("MA1234567").orElseThrow().id();

        HttpResponse<String> wrongPassword = laptop.post("/accounts/me/deactivate", "{\"password\":\"password2\"}");
        assertThat(wrongPassword.statusCode()).isEqualTo(400);
        assertThat(wrongPassword.body()).contains("WRONG_PASSWORD");
        assertThat(laptop.get("/auth/me").statusCode()).isEqualTo(200);

        String code = deactivate(laptop);
        assertThat(code).hasSize(12);
        assertThat(laptop.get("/auth/me").statusCode()).isEqualTo(401);
        assertThat(phone.get("/auth/me").statusCode()).isEqualTo(401);
        assertThat(login(phone, "maria", "password1").statusCode()).isEqualTo(401);

        assertThat(reactivate("MA1234567", "aaaaaaaaaaaa").statusCode()).isEqualTo(401);
        // Capital letters and spaces are fine
        assertThat(reactivate("ma1234567", " " + code.toUpperCase() + " ").statusCode()).isEqualTo(204);
        assertThat(login(phone, "maria", "password1").statusCode()).isEqualTo(200);
        assertThat(users.findByPassport("MA1234567").orElseThrow().id()).isEqualTo(idBefore);

        assertThat(reactivate("MA1234567", code).statusCode()).isEqualTo(401);
    }

    @Test
    void aCodeWorksOnceEvenForSimultaneousRequests() throws Exception {
        String code = deactivate(signedIn("nikos", "NI1234567"));
        List<Callable<Integer>> attempts =
                Collections.nCopies(8, () -> reactivate("NI1234567", code).statusCode());

        try (ExecutorService threads = Executors.newFixedThreadPool(attempts.size())) {
            int successes = 0;
            for (Future<Integer> answer : threads.invokeAll(attempts)) {
                if (answer.get() == 204) {
                    successes++;
                }
            }
            assertThat(successes).isEqualTo(1);
        }
    }

    @Test
    void refusesMoreThanTenAttemptsForOneAccount() throws Exception {
        TestBrowser browser = signedIn("eleni", "EL1234567");
        signedIn("petros", "PE1234567");

        for (int i = 0; i < AttemptLimiter.MAX_ATTEMPTS; i++) {
            assertThat(login(browser, "eleni", "wrong-password").statusCode()).isEqualTo(401);
        }

        HttpResponse<String> oneMore = login(browser, "Eleni", "password1");
        assertThat(oneMore.statusCode()).isEqualTo(429);
        assertThat(oneMore.body()).contains("TOO_MANY_ATTEMPTS");
        // Other people are not affected
        assertThat(login(browser, "petros", "password1").statusCode()).isEqualTo(200);
    }

    @Test
    void aSuccessfulSignInStartsTheCountAgain() throws Exception {
        TestBrowser browser = signedIn("sofia", "SO1234567");

        for (int round = 0; round < 2; round++) {
            for (int i = 0; i < AttemptLimiter.MAX_ATTEMPTS - 1; i++) {
                assertThat(login(browser, "sofia", "wrong-password").statusCode()).isEqualTo(401);
            }
            assertThat(login(browser, "sofia", "password1").statusCode()).isEqualTo(200);
        }
    }

    @Test
    void anOpenScreenIsNoPlaceToTryPasswords() throws Exception {
        TestBrowser browser = signedIn("anna", "AN1234567");
        String wrong = "{\"currentPassword\":\"wrong-one-1\",\"newPassword\":\"stolen-account-1\"}";
        for (int i = 0; i < AttemptLimiter.MAX_ATTEMPTS; i++) {
            // Both ask for the same password, so they count together
            HttpResponse<String> answer = i % 2 == 0 ? browser.post("/auth/change-password", wrong)
                    : browser.post("/accounts/me/deactivate", "{\"password\":\"wrong-one-1\"}");
            assertThat(answer.statusCode()).isEqualTo(400);
        }

        assertThat(browser.post("/accounts/me/deactivate", "{\"password\":\"password1\"}").statusCode())
                .isEqualTo(429);
        // A sign-in counts apart, so the owner is not locked out
        assertThat(login(new TestBrowser(port), "anna", "password1").statusCode()).isEqualTo(200);
    }

    private TestBrowser signedIn(String username, String passport) throws Exception {
        TestBrowser browser = new TestBrowser(port);
        HttpResponse<String> registered = browser.post("/auth/register", """
                {"email":"%s@example.com","username":"%s","fullName":"Test","password":"password1","passport":"%s"}"""
                .formatted(username, username, passport));
        assertThat(registered.statusCode()).isEqualTo(201);
        assertThat(login(browser, username, "password1").statusCode()).isEqualTo(200);
        return browser;
    }

    private static HttpResponse<String> login(TestBrowser browser, String login, String password) throws Exception {
        return browser.post("/auth/login", "{\"login\":\"%s\",\"password\":\"%s\"}".formatted(login, password));
    }

    private static String deactivate(TestBrowser browser) throws Exception {
        HttpResponse<String> answer = browser.post("/accounts/me/deactivate", "{\"password\":\"password1\"}");
        assertThat(answer.statusCode()).isEqualTo(200);
        return answer.body().replaceAll(".*\"code\":\"([^\"]+)\".*", "$1");
    }

    private HttpResponse<String> reactivate(String passport, String code) throws Exception {
        return new TestBrowser(port).post("/accounts/reactivate",
                "{\"passport\":\"%s\",\"code\":\"%s\"}".formatted(passport, code));
    }
}
