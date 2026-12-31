package io.github.pdrikos21.meltemi.live;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.TimeUnit;

import com.mongodb.client.MongoChangeStreamCursor;
import com.mongodb.client.model.changestream.ChangeStreamDocument;
import com.mongodb.client.model.changestream.FullDocument;

import org.bson.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.SmartLifecycle;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.flights.Flight;

/**
 * Listens to the change stream of the flights.
 *
 * <p>MongoDB reports every change to every instance of the API, whoever made it. So a passenger hears about a seat
 * that was taken through another instance, and the code that changes seats does not have to know about viewers.
 */
@Component
class FlightChanges implements SmartLifecycle {

    private static final Logger log = LoggerFactory.getLogger(FlightChanges.class);

    private static final Duration PAUSE_AFTER_FAILURE = Duration.ofSeconds(2);

    /** Asks MongoDB only for the code of the changed flight, and not for all of its seats. */
    private static final List<Document> CODE_ONLY = List.of(
            new Document("$match", new Document("operationType", new Document("$in", List.of("update", "replace")))),
            new Document("$project", new Document("operationType", 1).append("fullDocument.code", 1)));

    private final MongoTemplate mongo;
    private final LiveSeats liveSeats;

    private volatile Thread listener;

    FlightChanges(MongoTemplate mongo, LiveSeats liveSeats) {
        this.mongo = mongo;
        this.liveSeats = liveSeats;
    }

    @Override
    public void start() {
        listener = Thread.ofPlatform().daemon().name("flight-changes").unstarted(this::listen);
        listener.start();
    }

    @Override
    public void stop() {
        Thread stopped = listener;
        listener = null;
        if (stopped != null) {
            stopped.interrupt();
        }
    }

    @Override
    public boolean isRunning() {
        return listener != null;
    }

    /** False also for an old thread, when somebody stopped the listener and started it again. */
    private boolean isWanted() {
        return listener == Thread.currentThread();
    }

    private void listen() {
        while (isWanted()) {
            try (MongoChangeStreamCursor<ChangeStreamDocument<Document>> changes = open()) {
                // Nobody told us about the changes before this moment
                liveSeats.anythingMayHaveChanged();
                // The server cursor disappears when the collection does
                while (isWanted() && changes.getServerCursor() != null) {
                    report(changes.tryNext());
                }
            } catch (RuntimeException e) {
                if (isWanted()) {
                    log.warn("The change stream of the flights stopped, trying again: {}", e.getMessage());
                }
            }
            pause();
        }
    }

    private MongoChangeStreamCursor<ChangeStreamDocument<Document>> open() {
        return mongo.getCollection(mongo.getCollectionName(Flight.class)).watch(CODE_ONLY)
                .fullDocument(FullDocument.UPDATE_LOOKUP)
                // How long MongoDB waits for a change before it answers that there is none
                .maxAwaitTime(1, TimeUnit.SECONDS)
                .cursor();
    }

    private void report(ChangeStreamDocument<Document> change) {
        // Empty when a second passed without a change, or when the flight does not exist any more
        if (change != null && change.getFullDocument() != null) {
            liveSeats.flightChanged(change.getFullDocument().getString("code"));
        }
    }

    private void pause() {
        if (!isWanted()) {
            return;
        }
        try {
            Thread.sleep(PAUSE_AFTER_FAILURE);
        } catch (InterruptedException e) {
            // Only stop() interrupts, and the loop sees that by itself
        }
    }
}
