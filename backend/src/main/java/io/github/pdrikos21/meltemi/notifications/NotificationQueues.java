package io.github.pdrikos21.meltemi.notifications;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The queues of the notifications. Spring creates them with the first connection. */
@Configuration
class NotificationQueues {

    static final String INBOX = "meltemi.notifications";
    static final String FAILED = "meltemi.notifications.failed";

    /** A message that fails again and again leaves this queue, so it cannot stop the ones behind it. */
    @Bean
    Queue notificationInbox() {
        return QueueBuilder.durable(INBOX).deadLetterExchange("").deadLetterRoutingKey(FAILED).build();
    }

    /** Nobody listens here. A person looks at the messages and can move them back. */
    @Bean
    Queue failedNotifications() {
        return QueueBuilder.durable(FAILED).build();
    }

    @Bean
    Binding notificationsHearBookings(Queue notificationInbox, TopicExchange bookingNews) {
        return BindingBuilder.bind(notificationInbox).to(bookingNews).with("booking.*");
    }
}
