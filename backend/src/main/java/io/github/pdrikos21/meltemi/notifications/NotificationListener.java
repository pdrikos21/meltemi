package io.github.pdrikos21.meltemi.notifications;

import java.util.Objects;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import io.github.pdrikos21.meltemi.bookings.BookingNews;

/** Turns the news about bookings into notifications. */
@Component
class NotificationListener {

    private final MongoTemplate mongo;

    NotificationListener(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    /** RabbitMQ forgets the message only after this returns. How often it tries is in application.properties. */
    @RabbitListener(queues = NotificationQueues.INBOX)
    void onNews(BookingNews news) {
        // Without the id nobody could recognise a copy
        Objects.requireNonNull(news.eventId(), "News without an event id");
        try {
            mongo.insert(Notification.about(news));
        } catch (DuplicateKeyException e) {
            // The same news once more. The passenger already has the notification
        }
    }
}
