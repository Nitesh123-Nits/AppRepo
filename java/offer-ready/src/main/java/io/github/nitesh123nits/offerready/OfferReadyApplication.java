package io.github.nitesh123nits.offerready;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class OfferReadyApplication {

    public static void main(String[] args) {
        SpringApplication.run(OfferReadyApplication.class, args);
    }
}
