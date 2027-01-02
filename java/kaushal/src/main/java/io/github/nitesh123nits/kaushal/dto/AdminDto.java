package io.github.nitesh123nits.kaushal.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class AdminDto {
    private AdminDto() {}

    public record Publish(@Valid @NotNull SkillDraft draft, @NotNull @Pattern(regexp = "official|reviewed|community") String trust) {}
    public record EditSkill(@NotBlank @Size(max = 100) String title, @NotBlank @Size(max = 180) String summary,
                            @NotNull @Pattern(regexp = "beginner|intermediate|advanced") String level, @NotNull @Pattern(regexp = "official|reviewed|community") String trust,
                            @NotNull @Pattern(regexp = "PUBLISHED|HIDDEN") String status, boolean editorsPick, boolean securityFocused, @Size(max = 60) String owner,
                            @NotEmpty @Size(max = 4) List<@NotBlank String> categories, @NotNull @Size(max = 8) List<@NotBlank String> technologies,
                            @NotNull @Size(max = 4) List<@NotBlank String> domains,
                            @NotEmpty @Size(max = 15) List<@NotNull @Pattern(regexp = "[a-z0-9]+([.+-][a-z0-9]+)*") @Size(max = 40) String> tags) {}
    public record EditCategory(@NotNull @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)?") @Size(max = 100) String path, @NotBlank @Size(max = 60) String name, @NotNull @Size(max = 200) String description) {}
    public record EditTechnology(@NotNull @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*") @Size(max = 60) String slug, @NotBlank @Size(max = 60) String name,
                                 @NotNull @Pattern(regexp = "language|framework|data|platform|tool|ai|standard") String kind, @NotNull @Size(max = 20) List<@NotBlank @Size(max = 60) String> aliases) {}
    public record EditDomain(@NotNull @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*") @Size(max = 60) String slug, @NotBlank @Size(max = 60) String name, @NotNull @Size(max = 200) String description, @NotNull @Size(max = 30) List<@NotBlank @Size(max = 60) String> aliases) {}
    /** Renames a tag. When the new name exists already, the two are merged. */
    public record RenameTag(@NotBlank String from, @NotNull @Pattern(regexp = "[a-z0-9]+([.+-][a-z0-9]+)*") @Size(max = 40) String to) {}
    public record TagCount(String slug, long skills) {}
    public record Day(String day, long downloads) {}
    public record Top(String slug, String title, long downloads, long week) {}
    public record Analytics(long skills, long users, long pending, long openReports, long downloads, List<Day> days, List<Top> top) {}
    public record AuditEntry(long id, String occurredAt, String actor, String action, String target, String details) {}
}
