package com.example.architecture;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import java.net.URI;
import java.time.Duration;

@Validated
@ConfigurationProperties(prefix = "shop.payment")
public record PaymentProperties(
        @NotNull URI baseUrl,
        @NotBlank String apiKey,
        @DefaultValue("500ms") Duration connectTimeout,
        @DefaultValue("3s") Duration readTimeout,
        @Valid @DefaultValue Retry retry) {

    public record Retry(@DefaultValue("3") @Min(1) @Max(5) int attempts, @DefaultValue("200ms") Duration firstDelay) {}

    /** The generated toString would print the key into logs. */
    @Override
    public String toString() {
        return "PaymentProperties[baseUrl=" + baseUrl + ", apiKey=***]";
    }
}
