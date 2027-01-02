package io.github.nitesh123nits.kaushal.dto;

import java.util.List;

/** The same fields as CatalogEntry in the web app, so that both kinds of skills use the same screens. */
public record SkillSummary(String slug, String title, String summary, String description, String level, String trust, String status, String format, String license,
                           String maintainer, List<String> categories, List<String> technologies, List<String> domains, List<String> tags,
                           List<String> related, List<String> requires, List<String> conflicts, boolean securityFocused, boolean editorsPick,
                           String version, String updated, int files, long bytes) {}
