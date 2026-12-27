package io.github.nitesh123nits.penumbra.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** BCrypt reads at most 72 bytes, so longer passwords are refused and not silently cut. */
public record AuthRequest(
        @NotBlank @Email @Size(max = 254) String email,
        @NotBlank @Size(min = 10, max = 72) String password) {
    @Override
    public String toString() {
        return "AuthRequest[email=***, password=***]";
    }
}
