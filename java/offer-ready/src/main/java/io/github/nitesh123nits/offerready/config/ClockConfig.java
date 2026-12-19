package io.github.nitesh123nits.offerready.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;

/** An injectable clock keeps time-dependent logic (sync timestamps, rate limits) testable. */
@Configuration
public class ClockConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
