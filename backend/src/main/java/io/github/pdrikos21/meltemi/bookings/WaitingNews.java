package io.github.pdrikos21.meltemi.bookings;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Component;

/**
 * Tells Grafana how many news wait in the outbox. The number grows while RabbitMQ is away.
 *
 * <p>All instances share the outbox, so each of them reports the same number.
 */
@Component
class WaitingNews implements MeterBinder {

    private final MongoTemplate mongo;

    WaitingNews(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @Override
    public void bindTo(MeterRegistry registry) {
        Gauge.builder("meltemi.outbox.waiting", this, WaitingNews::count)
                .description("News about bookings that RabbitMQ does not have yet").register(registry);
    }

    private double count() {
        return mongo.count(Query.query(Criteria.where("publishedAt").is(null)), OutboxEvent.class);
    }
}
