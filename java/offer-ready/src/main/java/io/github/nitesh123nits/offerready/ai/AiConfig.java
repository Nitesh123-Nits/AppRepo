package io.github.nitesh123nits.offerready.ai;

import io.github.nitesh123nits.offerready.config.AppProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

@Configuration
public class AiConfig {

    @Bean
    AiClient aiClient(AppProperties props) {
        // Without a key the client is never called: AiService reports the feature as disabled.
        return new AnthropicAiClient(props.ai());
    }

    @Bean
    UserRateLimiter aiRateLimiter(AppProperties props, Clock clock) {
        return new UserRateLimiter(props.ai().requestsPerHour(), clock);
    }
}
