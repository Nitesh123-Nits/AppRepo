package com.example.caching;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;

import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;

public class ProductCache {
    private static final Logger log = LoggerFactory.getLogger(ProductCache.class);
    private static final String MISSING = "";
    private static final Duration TTL = Duration.ofMinutes(10);
    private static final Duration MISSING_TTL = Duration.ofSeconds(30);

    private final StringRedisTemplate redis;
    private final ConcurrentHashMap<String, CompletableFuture<Optional<String>>> loading = new ConcurrentHashMap<>();

    public ProductCache(StringRedisTemplate redis) { this.redis = redis; }

    public Optional<String> get(String tenantId, String productId, Function<String, Optional<String>> source) {
        String key = "v1:tenant:" + tenantId + ":product:" + productId;
        String cached = read(key);
        if (cached != null) return cached.equals(MISSING) ? Optional.empty() : Optional.of(cached);

        // One load per key in this instance. Others wait for the same result.
        CompletableFuture<Optional<String>> mine = new CompletableFuture<>();
        CompletableFuture<Optional<String>> running = loading.putIfAbsent(key, mine);
        if (running != null) return running.join();
        try {
            Optional<String> value = source.apply(productId);
            write(key, value);
            mine.complete(value);
            return value;
        } catch (RuntimeException e) {
            mine.completeExceptionally(e);
            throw e;
        } finally {
            loading.remove(key, mine);
        }
    }

    /** Call after the change has been committed. */
    public void evict(String tenantId, String productId) {
        redis.delete("v1:tenant:" + tenantId + ":product:" + productId);
    }

    private String read(String key) {
        try {
            return redis.opsForValue().get(key);
        } catch (DataAccessException e) {
            log.warn("Cache read failed, using the source: {}", e.getClass().getSimpleName());
            return null;
        }
    }

    private void write(String key, Optional<String> value) {
        Duration ttl = value.isPresent() ? TTL : MISSING_TTL;
        long jitter = ThreadLocalRandom.current().nextLong(ttl.toMillis() / 10 + 1);
        try {
            redis.opsForValue().set(key, value.orElse(MISSING), ttl.plusMillis(jitter));
        } catch (DataAccessException e) {
            log.warn("Cache write failed: {}", e.getClass().getSimpleName());
        }
    }
}
