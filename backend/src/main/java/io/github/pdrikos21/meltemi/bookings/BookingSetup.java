package io.github.pdrikos21.meltemi.bookings;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexOperations;

/** Creates the indexes, and with them the collections, before the first transaction needs them. */
@Configuration
class BookingSetup implements ApplicationRunner {

    private final MongoTemplate mongo;

    BookingSetup(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void run(ApplicationArguments args) {
        IndexOperations bookings = mongo.indexOps(Booking.class);
        bookings.createIndex(new Index().on("code", Sort.Direction.ASC).unique().named("code_unique"));
        // The last line of defence: one hold can never become two bookings
        bookings.createIndex(new Index().on("holdId", Sort.Direction.ASC).unique().named("hold_unique"));
        bookings.createIndex(new Index().on("userId", Sort.Direction.ASC).on("bookedAt", Sort.Direction.DESC)
                .named("history"));
        mongo.indexOps(CompletedRequest.class)
                .createIndex(new Index().on("deleteAt", Sort.Direction.ASC).expire(0).named("expiry"));
        mongo.indexOps(OutboxEvent.class).createIndex(new Index().on("publishedAt", Sort.Direction.ASC)
                .on("createdAt", Sort.Direction.ASC).named("waiting"));
    }
}
