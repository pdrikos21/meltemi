package io.github.pdrikos21.meltemi;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** Calls the status endpoint over real HTTP, against a real MongoDB in a container. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "meltemi.demo.enabled=true")
class StatusApiTests {

    @Value("${local.server.port}")
    private int port;

    @Test
    void reportsTheDatabaseAndTheUpcomingFlights() throws Exception {
        URI uri = URI.create("http://localhost:" + port + "/api/v1/status");
        try (HttpClient client = HttpClient.newHttpClient()) {
            HttpResponse<String> response =
                    client.send(HttpRequest.newBuilder(uri).build(), HttpResponse.BodyHandlers.ofString());

            assertThat(response.statusCode()).isEqualTo(200);
            // 63 cities, out and back, for two weeks
            assertThat(response.body())
                    .contains("\"api\":\"UP\"", "\"database\":\"UP\"", "\"upcomingFlights\":1764");
        }
    }
}
