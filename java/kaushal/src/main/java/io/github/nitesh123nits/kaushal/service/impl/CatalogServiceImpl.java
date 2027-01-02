package io.github.nitesh123nits.kaushal.service.impl;

import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import io.github.nitesh123nits.kaushal.dto.PageResponse;
import io.github.nitesh123nits.kaushal.dto.SkillDetails;
import io.github.nitesh123nits.kaushal.dto.SkillDraft.PackageFile;
import io.github.nitesh123nits.kaushal.dto.SkillQuery;
import io.github.nitesh123nits.kaushal.dto.SkillSummary;
import io.github.nitesh123nits.kaushal.exception.ApiException;
import io.github.nitesh123nits.kaushal.repository.CollectionRepository;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.service.CatalogService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@Service
@Transactional(readOnly = true)
public class CatalogServiceImpl implements CatalogService {
    /** A fixed time, so that the same version always gives the same bytes. */
    private static final LocalDateTime ENTRY_TIME = LocalDateTime.of(2026, 1, 1, 0, 0);
    private final SkillRepository skills;
    private final CollectionRepository collections;

    public CatalogServiceImpl(SkillRepository skills, CollectionRepository collections) {
        this.skills = skills;
        this.collections = collections;
    }

    @Override
    public PageResponse<SkillSummary> search(SkillQuery q) { return new PageResponse<>(skills.search(q, false), skills.count(q, false), q.page(), q.size()); }

    @Override
    public SkillDetails details(String slug, String version) {
        SkillSummary skill = published(slug);
        return new SkillDetails(skill, skills.versions(slug), files(skill, version));
    }

    @Override
    public String skillMarkdown(String slug, String version) { return files(published(slug), version).getFirst().content(); }

    @Override
    public byte[] zip(String slug, String version) {
        SkillSummary skill = published(slug);
        return write(List.of(new Folder(slug, files(skill, version))));
    }

    @Override
    public byte[] zipAll(List<String> slugs) { return write(slugs.stream().distinct().map(this::published).map(s -> new Folder(s.slug(), files(s, null))).toList()); }

    @Override
    public List<CollectionDto> collections() { return collections.all(); }

    @Override
    public byte[] collectionZip(String slug) { return zipAll(collections.find(slug).orElseThrow(() -> ApiException.notFound("Collection")).skills()); }

    private SkillSummary published(String slug) { return skills.findPublished(slug).orElseThrow(() -> ApiException.notFound("Skill")); }

    private List<PackageFile> files(SkillSummary skill, String version) {
        List<PackageFile> files = skills.files(skill.slug(), version == null ? skill.version() : version);
        if (files.isEmpty()) throw ApiException.notFound("Version");
        return files;
    }

    private record Folder(String name, List<PackageFile> files) {}

    private static byte[] write(List<Folder> folders) {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes, StandardCharsets.UTF_8)) {
            for (Folder folder : folders)
                for (PackageFile file : folder.files()) {
                    ZipEntry entry = new ZipEntry(folder.name() + "/" + file.path());
                    entry.setTimeLocal(ENTRY_TIME);
                    zip.putNextEntry(entry);
                    zip.write(file.content().getBytes(StandardCharsets.UTF_8));
                    zip.closeEntry();
                }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return bytes.toByteArray();
    }
}
