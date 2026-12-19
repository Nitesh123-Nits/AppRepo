package io.github.nitesh123nits.offerready.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.util.List;

/** Typed configuration under {@code offer-ready.*}; validated at startup so misconfiguration fails fast. */
@Validated
@ConfigurationProperties(prefix = "offer-ready")
public record AppProperties(@Valid @NotNull Jwt jwt, @Valid @NotNull Cors cors, @Valid @NotNull Ai ai) {

    public record Jwt(String secret, @NotNull Duration ttl) {
        public byte[] secretBytes() {
            if (secret == null || secret.length() < 32) {
                throw new IllegalStateException("offer-ready.jwt.secret (JWT_SECRET) must be set and at least 32 characters long");
            }
            return secret.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        }
    }

    public record Cors(@NotNull List<String> allowedOrigins) {}

    public record Ai(String apiKey, String model, @NotNull String baseUrl, @NotNull Duration timeout, @Min(1) int requestsPerHour) {
        public boolean enabled() {
            return apiKey != null && !apiKey.isBlank() && model != null && !model.isBlank();
        }
    }
}
