package io.github.pdrikos21.meltemi.live;

import java.util.List;
import java.util.Map;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.handler.SimpleUrlHandlerMapping;
import org.springframework.web.socket.server.support.OriginHandshakeInterceptor;
import org.springframework.web.socket.server.support.WebSocketHttpRequestHandler;

/**
 * Opens the WebSocket of a flight.
 *
 * <p>A socket starts as an ordinary GET request, so SecurityConfig has already checked who is asking.
 */
@Configuration
class LiveConfig {

    @Bean
    HandlerMapping liveSeatsMapping(LiveSeats liveSeats) {
        WebSocketHttpRequestHandler socket = new WebSocketHttpRequestHandler(liveSeats);
        // Browsers send our cookie also when another site opens the socket, so only our own pages may do it
        socket.setHandshakeInterceptors(List.of(new OriginHandshakeInterceptor()));
        return new SimpleUrlHandlerMapping(Map.of("/api/v1/flights/*/live", socket), 1);
    }
}
