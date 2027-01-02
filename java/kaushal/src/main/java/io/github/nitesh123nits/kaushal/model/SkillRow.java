package io.github.nitesh123nits.kaushal.model;

/** What the services need to decide about a skill. */
public record SkillRow(long id, String slug, Long ownerId, String trust, String status, String currentVersion) {}
