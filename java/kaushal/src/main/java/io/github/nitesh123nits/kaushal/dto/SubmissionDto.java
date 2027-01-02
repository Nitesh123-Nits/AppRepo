package io.github.nitesh123nits.kaushal.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class SubmissionDto {
    private SubmissionDto() {}

    public record Summary(long id, String slug, String version, String title, String status, int revision, String author, String createdAt, String updatedAt) {}
    public record Decision(String reviewer, int revision, String decision, String note, String decidedAt) {}
    /** {@code published} holds the files that readers see today, so a reviewer can compare. Empty for a new skill. */
    public record Details(Summary submission, SkillDraft draft, List<Decision> history, List<SkillDraft.PackageFile> published) {}
    /** The reviewer sends the revision they read. If the author changed it meanwhile, the decision is refused. */
    public record Decide(@Min(1) int revision, @NotNull @Pattern(regexp = "APPROVED|CHANGES_REQUESTED|REJECTED") String decision, @NotBlank @Size(max = 2000) String note,
                         @Pattern(regexp = "reviewed|community") String trust) {}
}
