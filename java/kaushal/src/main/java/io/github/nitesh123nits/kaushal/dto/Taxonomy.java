package io.github.nitesh123nits.kaushal.dto;

import java.util.List;

public record Taxonomy(List<Category> categories, List<Technology> technologies, List<Domain> domains) {
    public record Category(String slug, String name, String description, List<Child> children) {}
    public record Child(String slug, String name) {}
    public record Technology(String slug, String name, String kind, List<String> aliases) {}
    public record Domain(String slug, String name, String description, List<String> aliases) {}
}
