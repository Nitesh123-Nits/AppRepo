package io.github.nitesh123nits.bookshelf.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** @param updatedAt when the user made the change, in epoch milliseconds on their device */
public record ProgressItem(
        @NotBlank @Size(max = 80) String bookId,
        @NotBlank @Size(max = 40) String chapterId,
        boolean completed,
        boolean bookmarked,
        @Positive long updatedAt) {}
