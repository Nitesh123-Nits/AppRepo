package io.github.nitesh123nits.kaushal.dto;

/** Empty values mean "no filter". */
public record SkillQuery(String q, String category, String technology, String domain, String tag, String level, String trust, Boolean securityFocused, String updatedSince, String sort, int page, int size) {}
