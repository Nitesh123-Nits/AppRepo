package io.github.nitesh123nits.kaushal.model;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.util.HexFormat;

public record UserAccount(long id, String username, String email, String passwordHash, String displayName, String bio, String website, Role role, OffsetDateTime createdAt) {
    /** Changes with the password. Tokens carry it, so a new password ends all older sessions. */
    public String credentialsVersion() {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(passwordHash.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash, 0, 8);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public String toString() { return "UserAccount[id=" + id + ", username=" + username + "]"; }
}
