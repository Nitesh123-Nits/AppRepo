package io.github.nitesh123nits.viveka.dto;

import java.time.Instant;

public record PackSummary(String id, String title, int version, boolean published, Instant updatedAt) {}
