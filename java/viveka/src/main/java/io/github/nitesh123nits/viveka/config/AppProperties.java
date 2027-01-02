package io.github.nitesh123nits.viveka.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import java.time.Duration;
import java.util.List;

/** Typed configuration under {@code viveka.*}, validated at startup so that mistakes fail fast. */
@Validated
@ConfigurationProperties(prefix = "viveka")
public record AppProperties(@Valid @NotNull Jwt jwt, @Valid @NotNull Cors cors, @NotNull Editor editor, @Valid @NotNull Ai ai) {

    public record Jwt(
            @NotNull @Size(min = 32, message = "JWT_SECRET must be set and at least 32 characters long") String secret,
            @NotNull Duration ttl) {
        @Override
        public String toString() { return "Jwt[secret=***, ttl=" + ttl + "]"; }
    }

    public record Cors(@NotEmpty List<String> allowedOrigins) {}

    /** The AI coach is off until a key is set. Everything else works without it. */
    public record Ai(String apiKey, @NotBlank String model, @NotBlank String baseUrl, @NotNull Duration timeout, @Min(1) int requestsPerHour) {
        public boolean enabled() { return apiKey != null && !apiKey.isBlank(); }

        @Override
        public String toString() { return "Ai[enabled=" + enabled() + ", model=" + model + "]"; }
    }

    /** The first editor account, created at startup when both values are set. Sign-up can never grant the role. */
    public record Editor(String email, String password) {
        public boolean isConfigured() { return email != null && !email.isBlank() && password != null && !password.isBlank(); }

        @Override
        public String toString() { return "Editor[configured=" + isConfigured() + "]"; }
    }
}
