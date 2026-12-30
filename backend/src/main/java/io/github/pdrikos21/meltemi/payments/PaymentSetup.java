package io.github.pdrikos21.meltemi.payments;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;

/** Prepares the collection of the payments. */
@Configuration
class PaymentSetup implements ApplicationRunner {

    private final MongoTemplate mongo;

    PaymentSetup(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void run(ApplicationArguments args) {
        // Helps the job that looks for forgotten payments
        mongo.indexOps(Payment.class).createIndex(new Index().on("status", Sort.Direction.ASC)
                .on("holdEndsAt", Sort.Direction.ASC).named("status_hold_end"));
    }
}
