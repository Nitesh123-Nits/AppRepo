package io.github.nitesh123nits.offerready.progress;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Wire contracts for progress sync, shared by the web/PWA and Android clients (same JavaScript client code). */
public final class ProgressDtos {

    private ProgressDtos() {}

    public record Item(
            @NotBlank @Size(max = 120) String questionId,
            @NotNull @Pattern(regexp = "ns|ip|done|rev") String status,
            boolean bookmarked,
            boolean difficult,
            @Size(max = 10_000) String note,
            @Pattern(regexp = "\\d{4}-\\d{2}-\\d{2}") String srsDue,
            @Min(0) @Max(36_500) int srsInterval,
            @Min(0) @Max(10) double srsEase,
            @Min(0) int srsReps,
            @Min(0) int srsLapses,
            @PositiveOrZero long updatedAt) {}

    public record MockResult(
            @NotBlank @Size(max = 120) String questionId,
            @Min(0) @Max(4) int rating,
            @Min(0) int seconds,
            @Min(0) int pointsHit,
            @Min(0) int pointsTotal) {}

    public record Mock(
            @NotBlank @Size(max = 40) String clientId,
            @NotBlank @Size(max = 40) String kind,
            @Size(max = 60) String company,
            @PositiveOrZero long startedAt,
            @NotNull @Size(max = 50) List<@Valid MockResult> results) {}

    public record SyncRequest(
            @PositiveOrZero long since,
            @NotNull @Size(max = 5_000) List<@Valid Item> items,
            @NotNull @Size(max = 500) List<@Valid Mock> mocks) {}

    public record SyncResponse(List<Item> items, List<Mock> mocks, long serverTime, int accepted, int ignored) {}
}
