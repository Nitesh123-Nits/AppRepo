package io.github.nitesh123nits.penumbra;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
@ConfigurationPropertiesScan
public class PenumbraApplication {
    public static void main(String[] args) {
        SpringApplication.run(PenumbraApplication.class, args);
    }
}
