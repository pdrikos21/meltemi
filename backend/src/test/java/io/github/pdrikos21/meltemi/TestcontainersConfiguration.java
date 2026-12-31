package io.github.pdrikos21.meltemi;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.testcontainers.mongodb.MongoDBContainer;
import org.testcontainers.utility.DockerImageName;

/** Gives the tests a real MongoDB, the same version as docker-compose.yml. */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    /**
     * Transactions work only in a replica set, even when it has a single member.
     *
     * @param settings meltemi.test.places says how many writes MongoDB lets work at the same time, 5 at least. Without
     *                 it, MongoDB decides by itself, and then a test can pass here and fail on a smaller computer
     */
    @Bean
    @ServiceConnection
    MongoDBContainer mongoDbContainer(Environment settings) {
        MongoDBContainer mongo = new MongoDBContainer(DockerImageName.parse("mongo:8.0")).withReplicaSet();
        String places = settings.getProperty("meltemi.test.places");
        if (places != null) {
            // Takes the place of the command that withReplicaSet has set, so it has to repeat the name of the set
            mongo.withCommand("--replSet", "docker-rs", "--setParameter",
                    "storageEngineConcurrentWriteTransactions=" + places);
        }
        return mongo;
    }
}
