package io.github.pdrikos21.meltemi.live;

import java.io.IOException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PingMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * Tells everyone who looks at a flight that something in it changed.
 *
 * <p>The message says only that, never which seat or who. The web app then reads the seats with an ordinary request,
 * which checks the person again and shows each one what that person may see.
 */
@Component
class LiveSeats extends TextWebSocketHandler {

    private static final TextMessage CHANGED = new TextMessage("changed");

    /** A device that does not read its messages for so long is probably gone */
    private static final int SEND_LIMIT_MS = 5_000;
    private static final int BUFFER_LIMIT_BYTES = 16 * 1024;

    private record Viewer(String flightCode, WebSocketSession session) {
    }

    private final Map<String, Viewer> viewers = new ConcurrentHashMap<>();
    private final Set<String> changedFlights = ConcurrentHashMap.newKeySet();

    LiveSeats(MeterRegistry registry) {
        Gauge.builder("meltemi.viewers", viewers, Map::size)
                .description("People who look at a cabin through this instance").register(registry);
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        // The address is /api/v1/flights/{code}/live
        String[] path = session.getUri().getPath().split("/");
        viewers.put(session.getId(), new Viewer(path[path.length - 2],
                new ConcurrentWebSocketSessionDecorator(session, SEND_LIMIT_MS, BUFFER_LIMIT_BYTES)));
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        viewers.remove(session.getId());
    }

    void flightChanged(String flightCode) {
        changedFlights.add(flightCode);
    }

    /** For the moments when we may have missed something. */
    void anythingMayHaveChanged() {
        viewers.values().forEach(viewer -> changedFlights.add(viewer.flightCode()));
    }

    /** Waits a moment and sends one message for many changes, so a busy flight cannot flood its viewers. */
    @Scheduled(fixedDelay = 300)
    void tellViewers() {
        Set<String> flights = Set.copyOf(changedFlights);
        // Removed before sending: a change that arrives from now on gets its own message
        changedFlights.removeAll(flights);
        viewers.values().stream().filter(viewer -> flights.contains(viewer.flightCode()))
                .forEach(viewer -> send(viewer, CHANGED));
    }

    /** Keeps quiet connections open, because proxies close them after about a minute. */
    @Scheduled(fixedDelayString = "PT25S")
    void ping() {
        viewers.values().forEach(viewer -> send(viewer, new PingMessage()));
    }

    private void send(Viewer viewer, WebSocketMessage<?> message) {
        try {
            viewer.session().sendMessage(message);
        } catch (IOException | RuntimeException e) {
            // The device is gone or too slow. When it comes back, it connects again and reads everything
            viewers.remove(viewer.session().getId());
            close(viewer.session());
        }
    }

    private static void close(WebSocketSession session) {
        try {
            session.close(CloseStatus.SESSION_NOT_RELIABLE);
        } catch (IOException | RuntimeException e) {
            // Nobody is left to tell
        }
    }
}
