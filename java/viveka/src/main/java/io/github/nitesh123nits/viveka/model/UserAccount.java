package io.github.nitesh123nits.viveka.model;

public record UserAccount(long id, String email, String passwordHash, Role role) {}
