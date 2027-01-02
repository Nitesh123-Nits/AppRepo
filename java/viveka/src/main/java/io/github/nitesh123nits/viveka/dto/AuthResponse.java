package io.github.nitesh123nits.viveka.dto;

import io.github.nitesh123nits.viveka.model.Role;

public record AuthResponse(String token, long expiresInSeconds, String email, Role role) {}
