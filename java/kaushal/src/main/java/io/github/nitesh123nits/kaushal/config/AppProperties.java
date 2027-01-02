package io.github.nitesh123nits.kaushal.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.util.List;

/** Typed configuration under {@code kaushal.*}, validated at startup so that mistakes fail fast. */
@Validated
@ConfigurationProperties(prefix = "kaushal")
public record AppProperties(@Valid @NotNull Jwt jwt, @Valid @NotNull Cors cors, @NotNull Admin admin, @Valid @NotNull Limits limits) {

    public record Jwt(@NotNull @Size(min = 32, message = "JWT_SECRET must be set and at least 32 characters long") String secret, @NotNull Duration ttl) {
        @Override
        public String toString() { return "Jwt[secret=***, ttl=" + ttl + "]"; }
    }

    public record Cors(@NotEmpty List<String> allowedOrigins) {}

    /** The first administrator, created at startup when both values are set. Sign-up can never grant the role. */
    public record Admin(String email, String password) {
        public boolean isConfigured() { return email != null && !email.isBlank() && password != null && !password.isBlank(); }

        @Override
        public String toString() { return "Admin[configured=" + isConfigured() + "]"; }
    }

    /** Requests per minute and visitor. */
    public record Limits(@Min(1) int auth, @Min(1) int write, @Min(1) int read, boolean trustProxy) {}
}
