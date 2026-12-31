package io.github.pdrikos21.meltemi.bookings;

import java.time.Duration;
import java.util.List;

import org.bson.Document;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexOperations;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;

import io.github.pdrikos21.meltemi.config.DatabaseSetup;

/** Creates the indexes, and with them the collections, before the first transaction needs them. */
@Configuration
class BookingSetup implements ApplicationRunner, DatabaseSetup {

    private static final Duration KEEP_SENT_EVENTS = Duration.ofDays(7);

    private final MongoTemplate mongo;

    BookingSetup(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void run(ApplicationArguments args) {
        // Before the indexes, because two tickets without a token would break the unique one
        giveTripsToOldBookings();
        giveTokensToOldBookings();
        createIndexes();
    }

    @Override
    public void createIndexes() {
        IndexOperations bookings = mongo.indexOps(Booking.class);
        bookings.createIndex(new Index().on("code", Sort.Direction.ASC).unique().named("code_unique"));
        bookings.createIndex(new Index().on("boardingToken", Sort.Direction.ASC).unique()
                .named("boarding_token_unique"));
        // The last line of defence: one hold can never become two bookings
        bookings.createIndex(new Index().on("holdId", Sort.Direction.ASC).unique().named("hold_unique"));
        bookings.createIndex(new Index().on("tripCode", Sort.Direction.ASC).named("trip"));
        bookings.createIndex(new Index().on("userId", Sort.Direction.ASC).on("bookedAt", Sort.Direction.DESC)
                .named("history"));
        // Matches the list of the gate
        bookings.createIndex(new Index().on("flightCode", Sort.Direction.ASC).on("status", Sort.Direction.ASC)
                .named("flight"));
        mongo.indexOps(CompletedRequest.class)
                .createIndex(new Index().on("deleteAt", Sort.Direction.ASC).expire(0).named("expiry"));
        mongo.indexOps(OutboxEvent.class).createIndex(new Index().on("publishedAt", Sort.Direction.ASC)
                .on("createdAt", Sort.Direction.ASC).named("waiting"));
        // An event that waits has no date here, so MongoDB never removes it
        mongo.indexOps(OutboxEvent.class).createIndex(new Index().on("publishedAt", Sort.Direction.ASC)
                .expire(KEEP_SENT_EVENTS.toSeconds()).named("expiry"));
    }

    /** Tickets from the time when each seat had its own payment are trips of one ticket. */
    private void giveTripsToOldBookings() {
        mongo.getCollection(mongo.getCollectionName(Booking.class)).updateMany(
                new Document("tripCode", new Document("$exists", false)),
                List.of(new Document("$set", new Document("tripCode", "$code").append("tripSize", 1))));
    }

    /** Tickets that were sold before the QR code existed get one too. */
    private void giveTokensToOldBookings() {
        Criteria withoutToken = Criteria.where("boardingToken").is(null);
        for (Booking booking : mongo.find(Query.query(withoutToken), Booking.class)) {
            // Asks again for the missing token, because another instance may start at the same moment
            mongo.updateFirst(Query.query(Criteria.where("id").is(booking.id()).and("boardingToken").is(null)),
                    Update.update("boardingToken", BoardingToken.random()), Booking.class);
        }
    }
}
