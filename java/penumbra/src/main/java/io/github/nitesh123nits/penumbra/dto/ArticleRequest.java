package io.github.nitesh123nits.penumbra.dto;

import io.github.nitesh123nits.penumbra.model.ArticleStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** {@code version} is the version the editor opened, or 0 for a new article. */
public record ArticleRequest(
        @NotBlank @Size(max = 160) String title,
        @NotBlank @Size(max = 60_000) String source,
        @NotNull ArticleStatus status,
        @Min(0) int version) {}
