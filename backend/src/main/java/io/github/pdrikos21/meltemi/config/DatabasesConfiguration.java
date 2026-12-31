package io.github.pdrikos21.meltemi.config;

import com.mongodb.client.MongoClient;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.data.mongodb.autoconfigure.DataMongoAutoConfiguration;
import org.springframework.boot.mongodb.autoconfigure.MongoAutoConfiguration;
import org.springframework.boot.mongodb.autoconfigure.MongoConnectionDetails;
import org.springframework.context.annotation.Bean;

/**
 * Puts our databases in the place of the ones that Spring Boot would create.
 *
 * <p>The order matters. Spring Boot creates no connection to MongoDB when it finds databases of our own, so they have
 * to come after the connection and before everything that uses them. Only an auto-configuration can say this. The file
 * META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports names this class.
 */
@AutoConfiguration(after = MongoAutoConfiguration.class, before = DataMongoAutoConfiguration.class)
public class DatabasesConfiguration {

    @Bean
    Databases databases(MongoClient client, MongoConnectionDetails details) {
        return new Databases(client, details);
    }
}
