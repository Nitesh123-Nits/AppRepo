package io.github.nitesh123nits.kaushal.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class FeedbackDto {
    private FeedbackDto() {}

    public record WriteReview(@Min(1) @Max(5) int rating, @NotNull @Size(max = 2000) String body) {}
    public record Review(String username, String displayName, int rating, String body, String version, String updatedAt) {}
    public record WriteReport(@NotNull @Pattern(regexp = "OUTDATED|INCORRECT|INSECURE|LICENSE|SPAM|OTHER") String reason, @NotBlank @Size(max = 2000) String details) {}
    public record Report(long id, String slug, String title, String reporter, String reason, String details, String status, String resolution, String createdAt) {}
    public record Resolve(@NotNull @Pattern(regexp = "RESOLVED|DISMISSED") String status, @NotBlank @Size(max = 2000) String resolution, boolean hideSkill) {}
    public record Download(@NotNull @Size(max = 20) String version) {}
}
