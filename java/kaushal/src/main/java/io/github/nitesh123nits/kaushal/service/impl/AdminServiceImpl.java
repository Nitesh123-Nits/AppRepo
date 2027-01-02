package io.github.nitesh123nits.kaushal.service.impl;

import io.github.nitesh123nits.kaushal.dto.AdminDto;
import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import io.github.nitesh123nits.kaushal.dto.PageResponse;
import io.github.nitesh123nits.kaushal.dto.ProfileDto;
import io.github.nitesh123nits.kaushal.dto.SkillQuery;
import io.github.nitesh123nits.kaushal.dto.SkillSummary;
import io.github.nitesh123nits.kaushal.dto.Taxonomy;
import io.github.nitesh123nits.kaushal.exception.ApiException;
import io.github.nitesh123nits.kaushal.model.Role;
import io.github.nitesh123nits.kaushal.model.SkillRow;
import io.github.nitesh123nits.kaushal.model.UserAccount;
import io.github.nitesh123nits.kaushal.repository.AuditRepository;
import io.github.nitesh123nits.kaushal.repository.CollectionRepository;
import io.github.nitesh123nits.kaushal.repository.FeedbackRepository;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.repository.TaxonomyRepository;
import io.github.nitesh123nits.kaushal.repository.UserRepository;
import io.github.nitesh123nits.kaushal.service.AdminService;
import io.github.nitesh123nits.kaushal.service.SkillPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.function.BooleanSupplier;

@Service
@Transactional
public class AdminServiceImpl implements AdminService {
    private final SkillRepository skills;
    private final TaxonomyRepository taxonomy;
    private final CollectionRepository collections;
    private final FeedbackRepository feedback;
    private final UserRepository users;
    private final AuditRepository audit;
    private final SkillPublisher publisher;
    private final Clock clock;

    public AdminServiceImpl(SkillRepository skills, TaxonomyRepository taxonomy, CollectionRepository collections, FeedbackRepository feedback, UserRepository users,
                            AuditRepository audit, SkillPublisher publisher, Clock clock) {
        this.skills = skills;
        this.taxonomy = taxonomy;
        this.collections = collections;
        this.feedback = feedback;
        this.users = users;
        this.audit = audit;
        this.publisher = publisher;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public AdminDto.Analytics analytics() { return feedback.analytics(); }

    @Override
    @Transactional(readOnly = true)
    public List<AdminDto.AuditEntry> audit(long before) { return audit.latest(before, 100); }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SkillSummary> skills(SkillQuery q) { return new PageResponse<>(skills.search(q, true), skills.count(q, true), q.page(), q.size()); }

    @Override
    public void publish(String actor, long actorId, AdminDto.Publish r) {
        publisher.validate(r.draft());
        publisher.publish(r.draft(), r.trust(), r.trust().equals("official") ? null : actorId, actorId, OffsetDateTime.now(clock));
        audit.record(actor, "skill.published", r.draft().slug() + "@" + r.draft().version(), r.trust());
    }

    @Override
    public void editSkill(String actor, String slug, AdminDto.EditSkill r) {
        SkillRow skill = skills.findRow(slug).orElseThrow(() -> ApiException.notFound("Skill"));
        requireKnown(r.categories(), r.technologies(), r.domains());
        Long owner = r.owner() == null || r.owner().isBlank() ? null : user(r.owner()).id();
        skills.edit(skill.id(), r, owner);
        audit.record(actor, "skill.edited", slug, "trust " + r.trust() + ", " + r.status().toLowerCase(Locale.ROOT) + (r.editorsPick() ? ", editor's pick" : "") + (owner == null ? "" : ", owner " + r.owner()));
    }

    @Override
    public void saveCategory(String actor, AdminDto.EditCategory r) {
        try {
            taxonomy.upsertCategory(r.path(), r.name(), r.description(), true);
        } catch (IllegalArgumentException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_PARENT", e.getMessage());
        }
        audit.record(actor, "category.saved", r.path(), r.name());
    }

    @Override
    public void deleteCategory(String actor, String path) { delete(actor, "category", path, () -> taxonomy.deleteCategory(path)); }

    @Override
    public void saveTechnology(String actor, AdminDto.EditTechnology r) {
        taxonomy.upsertTechnology(new Taxonomy.Technology(r.slug(), r.name(), r.kind(), r.aliases()), true);
        skills.refreshSearch(null);
        audit.record(actor, "technology.saved", r.slug(), r.name());
    }

    @Override
    public void deleteTechnology(String actor, String slug) { delete(actor, "technology", slug, () -> taxonomy.deleteTechnology(slug)); }

    @Override
    public void saveDomain(String actor, AdminDto.EditDomain r) {
        taxonomy.upsertDomain(new Taxonomy.Domain(r.slug(), r.name(), r.description(), r.aliases()), true);
        skills.refreshSearch(null);
        audit.record(actor, "domain.saved", r.slug(), r.name());
    }

    @Override
    public void deleteDomain(String actor, String slug) { delete(actor, "domain", slug, () -> taxonomy.deleteDomain(slug)); }

    @Override
    @Transactional(readOnly = true)
    public List<AdminDto.TagCount> tags() { return taxonomy.tags(); }

    @Override
    public void renameTag(String actor, AdminDto.RenameTag r) {
        if (!taxonomy.renameTag(r.from(), r.to())) throw ApiException.notFound("Tag");
        skills.refreshSearch(null);
        audit.record(actor, "tag.renamed", r.from(), "to " + r.to());
    }

    @Override
    public void deleteTag(String actor, String slug) {
        delete(actor, "tag", slug, () -> taxonomy.deleteTag(slug));
        skills.refreshSearch(null);
    }

    @Override
    public void saveCollection(String actor, CollectionDto r) {
        if (collections.save(r) != r.skills().stream().distinct().count()) throw new ApiException(HttpStatus.BAD_REQUEST, "UNKNOWN_SKILL", "At least one of the skills does not exist");
        audit.record(actor, "collection.saved", r.slug(), r.skills().size() + " skills");
    }

    @Override
    public void deleteCollection(String actor, String slug) { delete(actor, "collection", slug, () -> collections.delete(slug)); }

    @Override
    @Transactional(readOnly = true)
    public List<ProfileDto.UserRow> users(String text) { return users.search(text.trim().toLowerCase(Locale.ROOT), 100); }

    /** Nobody changes their own role, so the last administrator cannot lock everyone out. */
    @Override
    public void changeRole(String actor, String username, Role role) {
        if (actor.equals(username)) throw new ApiException(HttpStatus.FORBIDDEN, "OWN_ROLE", "You cannot change your own role");
        UserAccount user = user(username);
        users.updateRole(user.id(), role);
        audit.record(actor, "user.role_changed", username, user.role() + " to " + role);
    }

    private UserAccount user(String username) { return users.findByUsername(username).orElseThrow(() -> ApiException.notFound("User")); }

    private void requireKnown(List<String> categories, List<String> technologies, List<String> domains) {
        List<String> unknown = taxonomy.unknown(categories, technologies, domains);
        if (!unknown.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "UNKNOWN_NAME", "Not in the catalogue: " + String.join(", ", unknown));
    }

    private void delete(String actor, String kind, String name, BooleanSupplier deletion) {
        try {
            if (!deletion.getAsBoolean()) throw ApiException.notFound(kind.substring(0, 1).toUpperCase(Locale.ROOT) + kind.substring(1));
        } catch (DataIntegrityViolationException e) {
            throw new ApiException(HttpStatus.CONFLICT, "IN_USE", "This " + kind + " is still in use. Move its skills first");
        }
        audit.record(actor, kind + ".deleted", name, "");
    }
}
