package com.example.observability;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.function.Supplier;

@Component
public class PaymentMetrics {
    /** An enum keeps the label to a few known values. */
    public enum Result { CAPTURED, DECLINED, UNKNOWN }

    private final MeterRegistry registry;

    public PaymentMetrics(MeterRegistry registry) { this.registry = registry; }

    public Result record(String provider, Supplier<Result> charge) {
        Timer.Sample sample = Timer.start(registry);
        Result result = Result.UNKNOWN; // stays unknown when the call throws
        try {
            result = charge.get();
            return result;
        } finally {
            sample.stop(Timer.builder("payment.duration")
                    .description("Time to get an answer from the payment provider")
                    .tag("provider", provider)
                    .tag("result", result.name().toLowerCase())
                    .serviceLevelObjectives(Duration.ofMillis(300), Duration.ofSeconds(1), Duration.ofSeconds(3))
                    .register(registry));
        }
    }
}
