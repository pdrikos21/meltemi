package io.github.pdrikos21.meltemi.bookings;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Sends the news that wait in the outbox to RabbitMQ.
 *
 * <p>A booking never waits for RabbitMQ. While it is away the news stay in MongoDB, and they leave when it is back.
 * An instance that stops between sending and remembering makes the next one send the same news again. So everything
 * is sent at least once, and whoever listens removes the copies.
 */
@Component
class NewsPublisher {

    private static final Logger log = LoggerFactory.getLogger(NewsPublisher.class);

    /** Long enough to send one message, and short enough when the instance that sends it dies. */
    private static final Duration CLAIM = Duration.ofSeconds(30);
    private static final int CONFIRMATION_MS = 5_000;

    private final MongoTemplate mongo;
    private final BookingRepository bookings;
    private final RabbitTemplate rabbit;
    private final Clock clock;
    private final boolean enabled;

    private boolean connected = true;

    NewsPublisher(MongoTemplate mongo, BookingRepository bookings, RabbitTemplate rabbit, Clock clock,
            @Value("${meltemi.messages.enabled}") boolean enabled) {
        this.mongo = mongo;
        this.bookings = bookings;
        this.rabbit = rabbit;
        this.clock = clock;
        this.enabled = enabled;
    }

    @Scheduled(fixedDelayString = "PT1S")
    void sendWaitingNews() {
        if (!enabled) {
            return;
        }
        try {
            boolean more = true;
            while (more) {
                more = sendNext();
            }
            if (!connected) {
                log.info("RabbitMQ is back, and all the waiting news were sent");
                connected = true;
            }
        } catch (AmqpException e) {
            // Once, not every second
            if (connected) {
                log.warn("RabbitMQ does not answer. The news wait in the outbox: {}", e.toString());
                connected = false;
            }
        }
    }

    /** @return false when nothing waits */
    private boolean sendNext() {
        OutboxEvent event = claim();
        if (event == null) {
            return false;
        }
        Query sameEvent = Query.query(Criteria.where("id").is(event.id()));
        try {
            bookings.findByCode(event.bookingCode()).ifPresent(booking -> send(newsOf(event, booking)));
        } catch (RuntimeException e) {
            mongo.updateFirst(sameEvent, new Update().unset("claimedUntil"), OutboxEvent.class);
            throw e;
        }
        mongo.updateFirst(sameEvent, new Update().set("publishedAt", clock.instant()).unset("claimedUntil"),
                OutboxEvent.class);
        return true;
    }

    /** The oldest event that nobody else is sending. One atomic update, so two instances cannot take the same one. */
    private OutboxEvent claim() {
        Instant now = clock.instant();
        Criteria waiting = Criteria.where("publishedAt").is(null).orOperator(
                Criteria.where("claimedUntil").is(null), Criteria.where("claimedUntil").lte(now));
        return mongo.findAndModify(Query.query(waiting).with(Sort.by("createdAt")),
                new Update().set("claimedUntil", now.plus(CLAIM)), FindAndModifyOptions.options().returnNew(true),
                OutboxEvent.class);
    }

    /** Returns only after RabbitMQ has confirmed that it keeps the message. */
    private void send(BookingNews news) {
        String key = switch (news.type()) {
            case BOOKING_CONFIRMED -> "booking.confirmed";
            case BOOKING_CANCELLED -> "booking.cancelled";
        };
        rabbit.invoke(channel -> {
            channel.convertAndSend(BookingNews.EXCHANGE, key, news);
            channel.waitForConfirmsOrDie(CONFIRMATION_MS);
            return true;
        });
    }

    private static BookingNews newsOf(OutboxEvent event, Booking booking) {
        return new BookingNews(event.id(), event.type(), booking.code(), booking.userId(), booking.destination(),
                booking.seat(), booking.priceCents(), event.createdAt());
    }
}
