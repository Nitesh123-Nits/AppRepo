package io.github.nitesh123nits.offerready.ai;

import com.fasterxml.jackson.databind.JsonNode;
import io.github.nitesh123nits.offerready.common.ApiException;
import io.github.nitesh123nits.offerready.config.AppProperties;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;

/** Calls the Anthropic Messages API (POST /v1/messages) with timeouts; the key never leaves the server. */
public class AnthropicAiClient implements AiClient {

    private final RestClient http;
    private final String model;

    public AnthropicAiClient(AppProperties.Ai props) {
        HttpClient jdk = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(jdk);
        factory.setReadTimeout(props.timeout());
        this.http = RestClient.builder()
                .baseUrl(props.baseUrl())
                .requestFactory(factory)
                .defaultHeader("x-api-key", props.apiKey())
                .defaultHeader("anthropic-version", "2023-06-01")
                .build();
        this.model = props.model();
    }

    @Override
    public String complete(String system, String user) {
        Map<String, Object> body = Map.of(
                "model", model,
                "max_tokens", 700,
                "system", system,
                "messages", List.of(Map.of("role", "user", "content", user)));
        try {
            JsonNode res = http.post().uri("/v1/messages")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
            StringBuilder text = new StringBuilder();
            if (res != null) {
                for (JsonNode block : res.path("content")) {
                    if ("text".equals(block.path("type").asText())) text.append(block.path("text").asText());
                }
            }
            return text.toString();
        } catch (RestClientException e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "The AI interviewer is unavailable right now");
        }
    }
}
