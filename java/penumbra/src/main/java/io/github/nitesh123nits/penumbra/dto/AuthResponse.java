package io.github.nitesh123nits.penumbra.dto;

import io.github.nitesh123nits.penumbra.model.Role;

public record AuthResponse(String token, long expiresInSeconds, String email, Role role) {}
