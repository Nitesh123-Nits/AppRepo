package io.github.nitesh123nits.kaushal.config;

import jakarta.servlet.http.HttpServletRequest;

/** Clients can forge X-Forwarded-For, so it is read only when the server runs behind its own proxy, and only its last entry. */
public final class ClientAddress {
    private ClientAddress() {}

    public static String of(HttpServletRequest request, boolean trustProxy) {
        String forwarded = trustProxy ? request.getHeader("X-Forwarded-For") : null;
        if (forwarded == null || forwarded.isBlank()) return request.getRemoteAddr();
        return forwarded.substring(forwarded.lastIndexOf(',') + 1).trim();
    }
}
