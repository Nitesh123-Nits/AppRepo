package io.github.nitesh123nits.kaushal.dto;

/** {@code rating} is null until somebody has rated the skill. */
public record SkillStats(long downloads, long week, Double rating, long ratings) {}
