package io.github.nitesh123nits.kaushal.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Clock;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Limits request size and rate per address, before any other work is done. Token buckets in memory:
 * each instance counts on its own, so move this to a gateway or Redis when more than one runs.
 */
@Component
@Order(-200) // before Spring Security (-100)
public class RequestLimitFilter extends OncePerRequestFilter {
    private static final long MAX_BODY_BYTES = 3_000_000;
    private static final int MAX_TRACKED = 20_000;

    private record Bucket(double tokens, long at) {}

    private final AppProperties.Limits limits;
    private final Clock clock;
    private final Map<String, Bucket> buckets = new LinkedHashMap<>(1024, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Bucket> eldest) { return size() > MAX_TRACKED; }
    };

    public RequestLimitFilter(AppProperties properties, Clock clock) {
        this.limits = properties.limits();
        this.clock = clock;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) { return !request.getRequestURI().startsWith("/api/") || HttpMethod.OPTIONS.matches(request.getMethod()); }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        boolean read = HttpMethod.GET.matches(request.getMethod());
        if (request.getContentLengthLong() > MAX_BODY_BYTES || request.getHeader("Transfer-Encoding") != null) {
            refuse(response, 413, "TOO_LARGE", "The request is too large");
            return;
        }
        boolean auth = request.getRequestURI().startsWith("/api/v1/auth/");
        int perMinute = auth ? limits.auth() : read ? limits.read() : limits.write();
        long wait = take((auth ? "a:" : read ? "r:" : "w:") + ClientAddress.of(request, limits.trustProxy()), perMinute);
        if (wait > 0) {
            response.setHeader("Retry-After", Long.toString(wait));
            refuse(response, 429, "TOO_MANY_REQUESTS", "Too many requests. Try again in " + wait + " seconds");
            return;
        }
        chain.doFilter(request, response);
    }

    /** Returns 0 when allowed, otherwise the seconds to wait. */
    private synchronized long take(String key, int perMinute) {
        long now = clock.millis();
        Bucket old = buckets.getOrDefault(key, new Bucket(perMinute, now));
        double perMilli = perMinute / 60_000.0;
        double tokens = Math.min(perMinute, old.tokens() + Math.max(0, now - old.at()) * perMilli);
        buckets.put(key, new Bucket(tokens >= 1 ? tokens - 1 : tokens, now));
        return tokens >= 1 ? 0 : Math.max(1, (long) Math.ceil((1 - tokens) / perMilli / 1000));
    }

    private static void refuse(HttpServletResponse response, int status, String code, String message) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.getWriter().write("{\"status\":" + status + ",\"code\":\"" + code + "\",\"detail\":\"" + message + "\"}");
    }
}
