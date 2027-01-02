package io.github.nitesh123nits.kaushal.dto;

import io.github.nitesh123nits.kaushal.model.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** BCrypt reads at most 72 bytes, so longer passwords are refused and not silently cut. */
public final class AuthDto {
    private AuthDto() {}

    public record Register(@NotNull @Pattern(regexp = "[a-z0-9][a-z0-9-]{2,29}", message = "Use 3 to 30 characters: a-z, 0-9 and hyphens") String username,
                           @NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(min = 10, max = 72) String password, @Size(max = 60) String displayName) {
        @Override
        public String toString() { return "Register[username=" + username + "]"; }
    }

    public record Login(@NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 200) String password) {
        @Override
        public String toString() { return "Login[***]"; }
    }

    public record Session(String token, long expiresInSeconds, String username, String displayName, Role role) {
        @Override
        public String toString() { return "Session[username=" + username + "]"; }
    }

    public record ChangePassword(@NotBlank String current, @NotBlank @Size(min = 10, max = 72) String next) {
        @Override
        public String toString() { return "ChangePassword[***]"; }
    }

    public record DeleteAccount(@NotBlank String password) {
        @Override
        public String toString() { return "DeleteAccount[***]"; }
    }
}
