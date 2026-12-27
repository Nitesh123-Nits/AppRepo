package io.github.nitesh123nits.penumbra.model;

import java.time.Instant;

/** One topic, stored as the plain-text block used in {@code apps/penumbra/content}. {@code version} is the optimistic lock. */
public record Article(String slug, String title, String source, ArticleStatus status, int version, Instant updatedAt) {}
