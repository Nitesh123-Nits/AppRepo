package io.github.nitesh123nits.viveka.ai;

import com.fasterxml.jackson.databind.JsonNode;
import io.github.nitesh123nits.viveka.config.AppProperties;
import io.github.nitesh123nits.viveka.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Calls POST /v1/messages with timeouts. The key never leaves the server, and what people write is never logged. */
@Component
public class AnthropicAiClient implements AiClient {
    private static final Logger log = LoggerFactory.getLogger(AnthropicAiClient.class);
    private final RestClient http;
    private final String model;

    public AnthropicAiClient(AppProperties properties) {
        AppProperties.Ai ai = properties.ai();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(ai.timeout());
        this.http = RestClient.builder().baseUrl(ai.baseUrl()).requestFactory(factory)
                .defaultHeader("x-api-key", ai.apiKey() == null ? "" : ai.apiKey()).defaultHeader("anthropic-version", "2023-06-01").build();
        this.model = ai.model();
    }

    @Override
    public String complete(String system, List<Turn> turns, int maxTokens) {
        Map<String, Object> body = Map.of("model", model, "max_tokens", maxTokens, "system", system,
                "messages", turns.stream().map(t -> Map.of("role", t.role().name().toLowerCase(Locale.ROOT), "content", t.text())).toList());
        StringBuilder text = new StringBuilder();
        try {
            JsonNode response = http.post().uri("/v1/messages").contentType(MediaType.APPLICATION_JSON).body(body).retrieve().body(JsonNode.class);
            if (response != null) for (JsonNode block : response.path("content")) if ("text".equals(block.path("type").asText())) text.append(block.path("text").asText());
        } catch (RestClientResponseException e) {
            log.warn("AI request failed with status {}", e.getStatusCode().value());
        } catch (RestClientException e) {
            log.warn("AI request failed: {}", e.getClass().getSimpleName());
        }
        if (text.toString().isBlank()) throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "The AI coach is not available right now");
        return text.toString().strip();
    }
}
