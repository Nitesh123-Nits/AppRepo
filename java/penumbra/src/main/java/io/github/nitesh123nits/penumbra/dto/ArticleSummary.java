package io.github.nitesh123nits.penumbra.dto;

import io.github.nitesh123nits.penumbra.model.ArticleStatus;

import java.time.Instant;

public record ArticleSummary(String slug, String title, ArticleStatus status, int version, Instant updatedAt) {}
