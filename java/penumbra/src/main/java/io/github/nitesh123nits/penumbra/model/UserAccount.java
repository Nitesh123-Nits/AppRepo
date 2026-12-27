package io.github.nitesh123nits.penumbra.model;

public record UserAccount(long id, String email, String passwordHash, Role role) {}
