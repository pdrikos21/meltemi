package io.github.pdrikos21.meltemi.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.MongoDatabaseFactory;
import org.springframework.data.mongodb.MongoTransactionManager;

/** Turns on transactions. Without this bean Spring would run every write on its own. */
@Configuration
class TransactionConfig {

    @Bean
    MongoTransactionManager transactionManager(MongoDatabaseFactory databases) {
        return new MongoTransactionManager(databases);
    }
}
