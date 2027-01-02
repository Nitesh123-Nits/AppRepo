package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import io.github.nitesh123nits.kaushal.dto.PageResponse;
import io.github.nitesh123nits.kaushal.dto.SkillDetails;
import io.github.nitesh123nits.kaushal.dto.SkillQuery;
import io.github.nitesh123nits.kaushal.dto.SkillSummary;

import java.util.List;

/** Everything a visitor can read and download without an account. */
public interface CatalogService {
    PageResponse<SkillSummary> search(SkillQuery query);
    /** @param version null for the current one */
    SkillDetails details(String slug, String version);
    String skillMarkdown(String slug, String version);
    byte[] zip(String slug, String version);
    byte[] zipAll(List<String> slugs);
    List<CollectionDto> collections();
    byte[] collectionZip(String slug);
}
