package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.SkillDraft;
import io.github.nitesh123nits.kaushal.exception.ApiException;
import io.github.nitesh123nits.kaushal.exception.QualityException;
import io.github.nitesh123nits.kaushal.model.SemVer;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.repository.TaxonomyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.List;

/** The single way into the public tables. Submissions, administrators and the official library all pass through here. */
@Component
public class SkillPublisher {
    private final SkillRepository skills;
    private final TaxonomyRepository taxonomy;
    private final SkillQualityChecker quality;

    public SkillPublisher(SkillRepository skills, TaxonomyRepository taxonomy, SkillQualityChecker quality) {
        this.skills = skills;
        this.taxonomy = taxonomy;
        this.quality = quality;
    }

    /** Checks content, category names and the version number, without changing anything. */
    public void validate(SkillDraft d) {
        List<String> findings = quality.check(d.slug(), d.files(), d.format());
        if (!findings.isEmpty()) throw new QualityException(findings);
        List<String> unknown = taxonomy.unknown(d.categories(), d.technologies(), d.domains());
        if (!unknown.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "UNKNOWN_NAME", "Not in the catalogue: " + String.join(", ", unknown));
        skills.findRow(d.slug()).ifPresent(existing -> {
            if (SemVer.parse(d.version()).compareTo(SemVer.parse(existing.currentVersion())) <= 0)
                throw new ApiException(HttpStatus.CONFLICT, "VERSION_NOT_NEWER", "The version must be higher than " + existing.currentVersion());
        });
    }

    /** Call inside a transaction. A published version never changes; the unique constraint refuses a second one with the same number. */
    public void publish(SkillDraft d, String trust, Long ownerId, Long publisherId, OffsetDateTime at) {
        String skillMd = d.files().stream().filter(f -> f.path().equals("SKILL.md")).findFirst().orElseThrow().content();
        skills.publish(d, SkillQualityChecker.description(skillMd), trust, ownerId, publisherId, at);
    }
}
