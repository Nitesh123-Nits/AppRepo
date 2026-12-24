package io.github.nitesh123nits.bookshelf.dto;

public record AuthResponse(String accessToken, String tokenType, long expiresInSeconds, String email) {}
