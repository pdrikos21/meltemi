package io.github.pdrikos21.meltemi.bookings;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The place in RabbitMQ where the news about bookings arrive. Spring creates it with the first connection. */
@Configuration
class NewsExchange {

    @Bean
    TopicExchange bookingNews() {
        return new TopicExchange(BookingNews.EXCHANGE);
    }

    /** Spring uses it for sending and for listening. */
    @Bean
    JacksonJsonMessageConverter messagesAreJson() {
        return new JacksonJsonMessageConverter();
    }
}
