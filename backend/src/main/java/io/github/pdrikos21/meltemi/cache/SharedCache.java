package io.github.pdrikos21.meltemi.cache;

import java.time.Duration;
import java.util.Collection;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Answers that many people ask for, kept in Redis for a short time so that every instance can use them.
 *
 * <p>Redis makes Meltemi faster and never decides anything. When it does not answer, MongoDB does. After a failure
 * nobody asks Redis for a while, because otherwise every single request would wait for it first.
 */
@Component
public class SharedCache {

    private static final Logger log = LoggerFactory.getLogger(SharedCache.class);
    private static final String PREFIX = "meltemi:";
    private static final Duration REST = Duration.ofSeconds(30);

    private final StringRedisTemplate redis;
    private final boolean enabled;
    private final JsonMapper json = JsonMapper.builder().build();

    /** In the time of System.nanoTime, null while Redis works. */
    private volatile Long restsUntil;

    SharedCache(StringRedisTemplate redis, @Value("${meltemi.cache.enabled}") boolean enabled) {
        this.redis = redis;
        this.enabled = enabled;
    }

    /**
     * @param fresh how long an answer may be repeated. It is also the longest time that a mistake can live
     * @param load  asks MongoDB
     */
    public <T> T read(String key, Class<T> type, Duration fresh, Supplier<T> load) {
        if (!enabled || rests()) {
            return load.get();
        }
        T known = parse(key, ask(() -> redis.opsForValue().get(PREFIX + key)), type);
        if (known != null) {
            return known;
        }
        T loaded = load.get();
        if (!rests()) {
            ask(() -> {
                redis.opsForValue().set(PREFIX + key, json.writeValueAsString(loaded), fresh);
                return null;
            });
        }
        return loaded;
    }

    /** After a change. It also tries while Redis rests, because an old answer is worse than a short wait. */
    public void forget(Collection<String> keys) {
        if (enabled && !keys.isEmpty()) {
            ask(() -> redis.delete(keys.stream().map(key -> PREFIX + key).toList()));
        }
    }

    /** Asks Redis itself. When it answers again, nobody has to wait for the end of the rest. */
    public boolean isUp() {
        if (!enabled || ask(() -> redis.execute((RedisCallback<String>) connection -> connection.ping())) == null) {
            return false;
        }
        restsUntil = null;
        return true;
    }

    private boolean rests() {
        Long until = restsUntil;
        return until != null && System.nanoTime() - until < 0;
    }

    /** @return null when Redis knows nothing or does not answer */
    private <A> A ask(Supplier<A> question) {
        try {
            return question.get();
        } catch (RuntimeException e) {
            if (!rests()) {
                log.warn("Redis does not answer, so MongoDB does it alone for {} seconds: {}", REST.toSeconds(),
                        e.toString());
            }
            restsUntil = System.nanoTime() + REST.toNanos();
            return null;
        }
    }

    private <T> T parse(String key, String saved, Class<T> type) {
        if (saved == null) {
            return null;
        }
        try {
            return json.readValue(saved, type);
        } catch (JacksonException e) {
            // Another version of Meltemi wrote it. The new answer replaces it
            log.info("Could not read {} from Redis: {}", key, e.toString());
            return null;
        }
    }
}
