package io.github.nitesh123nits.kaushal.dto;

import io.github.nitesh123nits.kaushal.model.Role;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class ProfileDto {
    private ProfileDto() {}

    /** Shown to everyone: no email address. */
    public record PublicProfile(String username, String displayName, String bio, String website, String since, List<SkillSummary> skills) {}
    public record Me(String username, String email, String displayName, String bio, String website, Role role, String since) {}
    public record Update(@NotBlank @Size(max = 60) String displayName, @NotNull @Size(max = 300) String bio,
                         @NotNull @Size(max = 200) @Pattern(regexp = "|https://[^\\s\"<>]+", message = "must start with https://") String website) {}
    public record UserRow(String username, String email, String displayName, Role role, String since, long skills) {}
    public record ChangeRole(@NotNull Role role) {}
}
