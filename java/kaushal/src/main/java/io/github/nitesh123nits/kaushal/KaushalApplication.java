package io.github.nitesh123nits.kaushal;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class KaushalApplication {
    public static void main(String[] args) {
        SpringApplication.run(KaushalApplication.class, args);
    }
}
