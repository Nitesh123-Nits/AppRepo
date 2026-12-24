package io.github.nitesh123nits.bookshelf.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.util.List;

/** Typed configuration under {@code bookshelf.*}, validated at startup so that mistakes fail fast. */
@Validated
@ConfigurationProperties(prefix = "bookshelf")
public record AppProperties(@Valid @NotNull Jwt jwt, @Valid @NotNull Cors cors) {

    public record Jwt(
            @NotNull @Size(min = 32, message = "JWT_SECRET must be set and at least 32 characters long") String secret,
            @NotNull Duration ttl) {
        @Override
        public String toString() {
            return "Jwt[secret=***, ttl=" + ttl + "]";
        }
    }

    public record Cors(@NotEmpty List<String> allowedOrigins) {}
}
