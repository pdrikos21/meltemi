package io.github.pdrikos21.meltemi.accounts;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import io.github.pdrikos21.meltemi.TestBrowser;
import io.github.pdrikos21.meltemi.TestcontainersConfiguration;

/** An application of its own, because all the other tests need more accounts than one address may create. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "meltemi.admin.password=",
        "meltemi.demo.enabled=false",
        "meltemi.limits.registrations=3" })
class RegistrationLimitTests {

    @Value("${local.server.port}")
    private int port;

    @Test
    void oneAddressCreatesOnlySoManyAccounts() throws Exception {
        for (int i = 1; i <= 3; i++) {
            assertThat(register("203.0.113.30", i)).isEqualTo(201);
        }

        assertThat(register("203.0.113.30", 4)).isEqualTo(429);
        // The fourth account was not created, and somebody at another address can have its name
        assertThat(register("203.0.113.31", 4)).isEqualTo(201);
    }

    private int register(String address, int number) throws Exception {
        return new TestBrowser(port).postFrom(address, "/auth/register", """
                {"email":"limit%1$d@example.com","username":"limit%1$d","fullName":"Test","password":"password1",\
                "passport":"LM000000%1$d"}""".formatted(number)).statusCode();
    }
}
