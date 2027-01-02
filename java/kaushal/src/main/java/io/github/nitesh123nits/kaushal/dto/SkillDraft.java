package io.github.nitesh123nits.kaushal.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.github.nitesh123nits.kaushal.model.SemVer;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/** One version of a skill with its metadata: what an author submits and what the publisher stores. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record SkillDraft(
        @NotNull @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*") @Size(min = 3, max = 64) String slug,
        @NotBlank @Size(max = 100) String title,
        @NotBlank @Size(max = 180) String summary,
        @NotNull @Pattern(regexp = "beginner|intermediate|advanced") String level,
        @NotEmpty @Size(max = 4) List<@NotBlank @Size(max = 100) String> categories,
        @Size(max = 8) List<@NotBlank @Size(max = 60) String> technologies,
        @Size(max = 4) List<@NotBlank @Size(max = 60) String> domains,
        @NotEmpty @Size(max = 15) List<@NotNull @Pattern(regexp = "[a-z0-9]+([.+-][a-z0-9]+)*") @Size(max = 40) String> tags,
        @Size(max = 12) List<@NotBlank @Size(max = 64) String> related,
        @Size(max = 12) List<@NotBlank @Size(max = 64) String> requires,
        @Size(max = 12) List<@NotBlank @Size(max = 64) String> conflicts,
        boolean securityFocused,
        @Pattern(regexp = "MIT|Apache-2\\.0|CC-BY-4\\.0|CC0-1\\.0|BSD-3-Clause") String license,
        @NotNull @Pattern(regexp = SemVer.PATTERN, message = "must look like 1.2.3") String version,
        @NotBlank @Size(max = 2000) String changelog,
        @Pattern(regexp = "standard|domain-pack") String format,
        @NotEmpty @Size(max = 40) List<@Valid @NotNull PackageFile> files) {

    public record PackageFile(@NotBlank @Size(max = 200) String path, @NotNull @Size(max = 200_000) String content) {}

    /** Optional lists and values get their defaults here, so that nothing later has to check for null. */
    public SkillDraft {
        categories = orEmpty(categories);
        technologies = orEmpty(technologies);
        domains = orEmpty(domains);
        tags = orEmpty(tags);
        related = orEmpty(related);
        requires = orEmpty(requires);
        conflicts = orEmpty(conflicts);
        files = orEmpty(files);
        license = license == null ? "MIT" : license;
        format = format == null ? "standard" : format;
    }

    private static <T> List<T> orEmpty(List<T> list) { return list == null ? List.of() : list; }

    @Override
    public String toString() { return "SkillDraft[" + slug + "@" + version + ", files=" + files.size() + "]"; }
}
