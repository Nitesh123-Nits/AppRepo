package io.github.nitesh123nits.offerready.auth;

import io.github.nitesh123nits.offerready.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;

/** Resolves the authenticated user's id from the token subject. */
public final class CurrentUser {

    private CurrentUser() {}

    public static long id(Jwt jwt) {
        if (jwt == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Sign in required");
        }
        try {
            return Long.parseLong(jwt.getSubject());
        } catch (NumberFormatException e) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "BAD_TOKEN", "Invalid token subject");
        }
    }
}
