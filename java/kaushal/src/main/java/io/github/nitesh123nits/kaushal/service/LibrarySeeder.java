package io.github.nitesh123nits.kaushal.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import io.github.nitesh123nits.kaushal.dto.SkillDraft;
import io.github.nitesh123nits.kaushal.dto.Taxonomy;
import io.github.nitesh123nits.kaushal.repository.CollectionRepository;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.repository.TaxonomyRepository;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Loads the official library that the web build generates (seed/library.json). Adds what is missing and never
 * overwrites: changes made by administrators stay, and a published version is never replaced.
 */
@Component
public class LibrarySeeder {
    @JsonIgnoreProperties(ignoreUnknown = true)
    record SeedVersion(String version, String date, String changelog, List<SkillDraft.PackageFile> files) {}
    @JsonIgnoreProperties(ignoreUnknown = true)
    record SeedSkill(String slug, String title, String summary, String level, List<String> categories, List<String> technologies, List<String> domains, List<String> tags,
                     List<String> related, List<String> requires, List<String> conflicts, boolean securityFocused, boolean editorsPick, String license, String format, List<SeedVersion> versions) {
        SkillDraft draft(SeedVersion v) {
            return new SkillDraft(slug, title, summary, level, categories, technologies, domains, tags, related, requires, conflicts, securityFocused, license, v.version(), v.changelog(), format, v.files());
        }
    }
    @JsonIgnoreProperties(ignoreUnknown = true)
    record Seed(Taxonomy taxonomy, List<CollectionDto> collections, List<SeedSkill> skills) {}

    private final ObjectMapper json;
    private final TaxonomyRepository taxonomy;
    private final SkillRepository skills;
    private final CollectionRepository collections;
    private final SkillPublisher publisher;

    public LibrarySeeder(ObjectMapper json, TaxonomyRepository taxonomy, SkillRepository skills, CollectionRepository collections, SkillPublisher publisher) {
        this.json = json;
        this.taxonomy = taxonomy;
        this.skills = skills;
        this.collections = collections;
        this.publisher = publisher;
    }

    /** Returns the number of versions added. */
    @Transactional
    public int seed() {
        Seed seed = read();
        for (Taxonomy.Category c : seed.taxonomy().categories()) {
            taxonomy.upsertCategory(c.slug(), c.name(), c.description(), false);
            for (Taxonomy.Child child : c.children()) taxonomy.upsertCategory(c.slug() + "/" + child.slug(), child.name(), "", false);
        }
        seed.taxonomy().technologies().forEach(t -> taxonomy.upsertTechnology(t, false));
        seed.taxonomy().domains().forEach(d -> taxonomy.upsertDomain(d, false));
        int added = 0;
        for (SeedSkill s : seed.skills()) {
            boolean isNew = skills.findRow(s.slug()).isEmpty();
            for (SeedVersion v : s.versions().reversed()) { // oldest first
                if (skills.hasVersion(s.slug(), v.version())) continue;
                publisher.publish(s.draft(v), "official", null, null, LocalDate.parse(v.date()).atStartOfDay().atOffset(ZoneOffset.UTC));
                added++;
            }
            if (isNew && s.editorsPick()) skills.setEditorsPick(s.slug(), true);
        }
        for (CollectionDto c : seed.collections()) if (!collections.exists(c.slug())) collections.save(c);
        return added;
    }

    private Seed read() {
        try (InputStream in = new ClassPathResource("seed/library.json").getInputStream()) {
            return json.readValue(in, Seed.class);
        } catch (IOException e) {
            throw new IllegalStateException("The official library could not be read", e);
        }
    }
}
