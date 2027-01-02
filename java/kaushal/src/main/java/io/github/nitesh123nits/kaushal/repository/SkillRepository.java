package io.github.nitesh123nits.kaushal.repository;

import io.github.nitesh123nits.kaushal.dto.AdminDto.EditSkill;
import io.github.nitesh123nits.kaushal.dto.SkillDetails.VersionInfo;
import io.github.nitesh123nits.kaushal.dto.SkillDraft;
import io.github.nitesh123nits.kaushal.dto.SkillQuery;
import io.github.nitesh123nits.kaushal.dto.SkillSummary;
import io.github.nitesh123nits.kaushal.model.SemVer;
import io.github.nitesh123nits.kaushal.model.SkillRow;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import static io.github.nitesh123nits.kaushal.repository.TaxonomyRepository.strings;

@Repository
public class SkillRepository {
    private static final String SUMMARY = """
            SELECT s.slug, s.title, s.summary, s.description, s.level, s.trust, s.status, s.format, s.license, coalesce(u.username, 'kaushal') AS maintainer,
                   ARRAY(SELECT c.path FROM skill_category x JOIN category c ON c.id = x.category_id WHERE x.skill_id = s.id ORDER BY c.position) AS categories,
                   ARRAY(SELECT t.slug FROM skill_technology x JOIN technology t ON t.id = x.technology_id WHERE x.skill_id = s.id ORDER BY t.id) AS technologies,
                   ARRAY(SELECT d.slug FROM skill_domain x JOIN domain d ON d.id = x.domain_id WHERE x.skill_id = s.id ORDER BY d.id) AS domains,
                   ARRAY(SELECT t.slug FROM skill_tag x JOIN tag t ON t.id = x.tag_id WHERE x.skill_id = s.id ORDER BY t.slug) AS tags,
                   ARRAY(SELECT r.other_slug FROM skill_relation r WHERE r.skill_id = s.id AND r.kind = 'RELATED' ORDER BY 1) AS related,
                   ARRAY(SELECT r.other_slug FROM skill_relation r WHERE r.skill_id = s.id AND r.kind = 'REQUIRES' ORDER BY 1) AS requires,
                   ARRAY(SELECT r.other_slug FROM skill_relation r WHERE r.skill_id = s.id AND r.kind = 'CONFLICTS' ORDER BY 1) AS conflicts,
                   s.security_focused, s.editors_pick, v.version, to_char(v.published_at, 'YYYY-MM-DD') AS updated, f.files, f.bytes
            FROM skill s
            JOIN skill_version v ON v.id = s.current_version
            LEFT JOIN app_user u ON u.id = s.owner_id
            CROSS JOIN LATERAL (SELECT count(*) AS files, coalesce(sum(octet_length(content)), 0) AS bytes FROM skill_file WHERE version_id = v.id) f
            """;
    /** Sorting is chosen from this list only, never built from the request. */
    private static final Map<String, String> ORDER = Map.of(
            "relevance", "ts_rank_cd(s.search, to_tsquery('english', :ts)) DESC, similarity(s.title, :q) DESC, s.editors_pick DESC, s.id",
            "updated", "v.published_at DESC, s.id DESC",
            "title", "s.title, s.id",
            "downloads", "(SELECT count(*) FROM download d WHERE d.skill_id = s.id) DESC, s.id",
            "trending", "(SELECT count(*) FROM download d WHERE d.skill_id = s.id AND d.day > current_date - 7) DESC, s.id",
            "rating", "(SELECT avg(rating) FROM review r WHERE r.skill_id = s.id) DESC NULLS LAST, s.id");

    private final JdbcClient jdbc;

    public SkillRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    private static SkillSummary summary(ResultSet rs, int n) throws SQLException {
        return new SkillSummary(rs.getString("slug"), rs.getString("title"), rs.getString("summary"), rs.getString("description"), rs.getString("level"), rs.getString("trust"), rs.getString("status"),
                rs.getString("format"), rs.getString("license"), rs.getString("maintainer"), strings(rs.getArray("categories")), strings(rs.getArray("technologies")), strings(rs.getArray("domains")),
                strings(rs.getArray("tags")), strings(rs.getArray("related")), strings(rs.getArray("requires")), strings(rs.getArray("conflicts")), rs.getBoolean("security_focused"),
                rs.getBoolean("editors_pick"), rs.getString("version"), rs.getString("updated"), rs.getInt("files"), rs.getLong("bytes"));
    }

    /** Words become prefixes, so "idemp" finds "idempotency". Everything except letters and digits is dropped, so the text cannot change the query. */
    static String prefixQuery(String text) {
        return Arrays.stream(text.toLowerCase().split("[^\\p{L}\\p{N}]+")).filter(w -> !w.isEmpty()).limit(10).map(w -> w + ":*").collect(Collectors.joining(" & "));
    }

    public List<SkillSummary> search(SkillQuery q, boolean includeHidden) {
        Map<String, Object> params = new HashMap<>();
        String where = where(q, includeHidden, params);
        boolean text = params.containsKey("ts");
        String order = ORDER.getOrDefault(q.sort(), ORDER.get("relevance"));
        if (!text && order.contains(":ts")) order = "s.editors_pick DESC, v.published_at DESC, s.id DESC";
        params.put("size", q.size());
        params.put("skip", (long) q.page() * q.size());
        return jdbc.sql(SUMMARY + where + " ORDER BY " + order + " LIMIT :size OFFSET :skip").params(params).query(SkillRepository::summary).list();
    }

    public long count(SkillQuery q, boolean includeHidden) {
        Map<String, Object> params = new HashMap<>();
        String where = where(q, includeHidden, params);
        return jdbc.sql("SELECT count(*) FROM skill s JOIN skill_version v ON v.id = s.current_version " + where).params(params).query(Long.class).single();
    }

    private static String where(SkillQuery q, boolean includeHidden, Map<String, Object> p) {
        List<String> all = new ArrayList<>();
        if (!includeHidden) all.add("s.status = 'PUBLISHED'");
        String ts = prefixQuery(q.q());
        if (!ts.isEmpty()) {
            all.add("(s.search @@ to_tsquery('english', :ts) OR similarity(s.title, :q) > 0.3)");
            p.put("ts", ts);
            p.put("q", q.q());
        }
        if (!q.category().isEmpty()) {
            all.add("EXISTS (SELECT 1 FROM skill_category x JOIN category c ON c.id = x.category_id WHERE x.skill_id = s.id AND (c.path = :category OR starts_with(c.path, :category || '/')))");
            p.put("category", q.category());
        }
        if (!q.technology().isEmpty()) {
            all.add("EXISTS (SELECT 1 FROM skill_technology x JOIN technology t ON t.id = x.technology_id WHERE x.skill_id = s.id AND t.slug = :technology)");
            p.put("technology", q.technology());
        }
        if (!q.domain().isEmpty()) {
            all.add("EXISTS (SELECT 1 FROM skill_domain x JOIN domain d ON d.id = x.domain_id WHERE x.skill_id = s.id AND d.slug = :domain)");
            p.put("domain", q.domain());
        }
        if (!q.tag().isEmpty()) {
            all.add("EXISTS (SELECT 1 FROM skill_tag x JOIN tag t ON t.id = x.tag_id WHERE x.skill_id = s.id AND t.slug = :tag)");
            p.put("tag", q.tag());
        }
        if (!q.level().isEmpty()) { all.add("s.level = :level"); p.put("level", q.level()); }
        if (!q.trust().isEmpty()) { all.add("s.trust = :trust"); p.put("trust", q.trust()); }
        if (q.securityFocused() != null) { all.add("s.security_focused = :security"); p.put("security", q.securityFocused()); }
        if (!q.updatedSince().isEmpty()) { all.add("v.published_at >= CAST(:since AS date)"); p.put("since", q.updatedSince()); }
        return all.isEmpty() ? "" : "WHERE " + String.join(" AND ", all);
    }

    public Optional<SkillSummary> findPublished(String slug) { return jdbc.sql(SUMMARY + "WHERE s.slug = :slug AND s.status = 'PUBLISHED'").param("slug", slug).query(SkillRepository::summary).optional(); }
    public List<SkillSummary> publishedBy(long userId) { return jdbc.sql(SUMMARY + "WHERE s.owner_id = :id AND s.status = 'PUBLISHED' ORDER BY v.published_at DESC LIMIT 200").param("id", userId).query(SkillRepository::summary).list(); }

    public Optional<SkillRow> findRow(String slug) {
        return jdbc.sql("SELECT s.id, s.slug, s.owner_id, s.trust, s.status, v.version AS current_version FROM skill s JOIN skill_version v ON v.id = s.current_version WHERE s.slug = :slug")
                .param("slug", slug).query(SkillRow.class).optional();
    }

    public List<VersionInfo> versions(String slug) {
        return jdbc.sql("SELECT v.version, to_char(v.published_at, 'YYYY-MM-DD') AS day, v.changelog FROM skill_version v JOIN skill s ON s.id = v.skill_id WHERE s.slug = :slug ORDER BY v.sort_key DESC")
                .param("slug", slug).query((rs, n) -> new VersionInfo(rs.getString(1), rs.getString(2), rs.getString(3).lines().toList())).list();
    }

    public List<SkillDraft.PackageFile> files(String slug, String version) {
        return jdbc.sql("""
                        SELECT f.path, f.content FROM skill_file f JOIN skill_version v ON v.id = f.version_id JOIN skill s ON s.id = v.skill_id
                        WHERE s.slug = :slug AND v.version = :version ORDER BY f.path <> 'SKILL.md', f.path""")
                .param("slug", slug).param("version", version).query(SkillDraft.PackageFile.class).list();
    }

    public boolean hasVersion(String slug, String version) {
        return jdbc.sql("SELECT count(*) FROM skill_version v JOIN skill s ON s.id = v.skill_id WHERE s.slug = :slug AND v.version = :version").param("slug", slug).param("version", version).query(Long.class).single() > 0;
    }

    /** Creates the skill or replaces its metadata, adds the version, and makes the highest version the current one. Call inside a transaction. */
    public void publish(SkillDraft d, String description, String trust, Long ownerId, Long publisherId, OffsetDateTime at) {
        long id = jdbc.sql("""
                        INSERT INTO skill (slug, title, summary, description, level, trust, format, license, owner_id, security_focused, updated_at)
                        VALUES (:slug, :title, :summary, :description, :level, :trust, :format, :license, :owner, :security, :at)
                        ON CONFLICT (slug) DO UPDATE SET title = excluded.title, summary = excluded.summary, description = excluded.description, level = excluded.level, trust = excluded.trust,
                            format = excluded.format, license = excluded.license, security_focused = excluded.security_focused, updated_at = excluded.updated_at
                        RETURNING id""")
                .param("slug", d.slug()).param("title", d.title()).param("summary", d.summary()).param("description", description).param("level", d.level()).param("trust", trust)
                .param("format", d.format()).param("license", d.license()).param("owner", ownerId, java.sql.Types.BIGINT).param("security", d.securityFocused()).param("at", at)
                .query(Long.class).single();
        long versionId = jdbc.sql("INSERT INTO skill_version (skill_id, version, sort_key, changelog, published_by, published_at) VALUES (:skill, :version, :key, :changelog, :by, :at) RETURNING id")
                .param("skill", id).param("version", d.version()).param("key", SemVer.parse(d.version()).sortKey()).param("changelog", d.changelog())
                .param("by", publisherId, java.sql.Types.BIGINT).param("at", at).query(Long.class).single();
        for (SkillDraft.PackageFile f : d.files())
            jdbc.sql("INSERT INTO skill_file (version_id, path, content) VALUES (:version, :path, :content)").param("version", versionId).param("path", f.path()).param("content", f.content()).update();
        jdbc.sql("UPDATE skill SET current_version = (SELECT id FROM skill_version WHERE skill_id = :id ORDER BY sort_key DESC LIMIT 1) WHERE id = :id").param("id", id).update();
        jdbc.sql("DELETE FROM skill_relation WHERE skill_id = :id").param("id", id).update();
        relate(id, "RELATED", d.related());
        relate(id, "REQUIRES", d.requires());
        relate(id, "CONFLICTS", d.conflicts());
        classify(id, d.categories(), d.technologies(), d.domains(), d.tags());
    }

    private void relate(long id, String kind, List<String> slugs) {
        jdbc.sql("INSERT INTO skill_relation (skill_id, kind, other_slug) SELECT :id, :kind, x FROM unnest(:slugs) x ON CONFLICT DO NOTHING")
                .param("id", id).param("kind", kind).param("slugs", slugs.toArray(String[]::new)).update();
    }

    private void classify(long id, List<String> categories, List<String> technologies, List<String> domains, List<String> tags) {
        for (String table : List.of("skill_category", "skill_technology", "skill_domain", "skill_tag")) jdbc.sql("DELETE FROM " + table + " WHERE skill_id = :id").param("id", id).update();
        link("INSERT INTO skill_category SELECT :id, id FROM category WHERE path = ANY(:names)", id, categories);
        link("INSERT INTO skill_technology SELECT :id, id FROM technology WHERE slug = ANY(:names)", id, technologies);
        link("INSERT INTO skill_domain SELECT :id, id FROM domain WHERE slug = ANY(:names)", id, domains);
        jdbc.sql("INSERT INTO tag (slug) SELECT x FROM unnest(:names) x ON CONFLICT DO NOTHING").param("names", tags.toArray(String[]::new)).update();
        link("INSERT INTO skill_tag SELECT :id, id FROM tag WHERE slug = ANY(:names)", id, tags);
        refreshSearch(id);
    }

    private void link(String sql, long id, List<String> names) { jdbc.sql(sql).param("id", id).param("names", names.toArray(String[]::new)).update(); }

    /** Title counts most, then tags and technologies with their other names, then summary and description. Pass null for all skills. */
    public void refreshSearch(Long id) {
        jdbc.sql("""
                        UPDATE skill s SET search =
                            setweight(to_tsvector('english', s.title || ' ' || replace(s.slug, '-', ' ')), 'A') ||
                            setweight(to_tsvector('english', coalesce((SELECT string_agg(replace(t.slug, '-', ' ') || ' ' || t.slug, ' ') FROM skill_tag x JOIN tag t ON t.id = x.tag_id WHERE x.skill_id = s.id), '')), 'B') ||
                            setweight(to_tsvector('english', coalesce((SELECT string_agg(t.name || ' ' || array_to_string(t.aliases, ' '), ' ') FROM skill_technology x JOIN technology t ON t.id = x.technology_id WHERE x.skill_id = s.id), '')), 'B') ||
                            setweight(to_tsvector('english', coalesce((SELECT string_agg(d.name || ' ' || array_to_string(d.aliases, ' '), ' ') FROM skill_domain x JOIN domain d ON d.id = x.domain_id WHERE x.skill_id = s.id), '')), 'C') ||
                            setweight(to_tsvector('english', s.summary), 'C') || setweight(to_tsvector('english', s.description), 'D')
                        WHERE CAST(:id AS bigint) IS NULL OR s.id = :id""")
                .param("id", id, java.sql.Types.BIGINT).update();
    }

    public void edit(long id, EditSkill e, Long ownerId) {
        jdbc.sql("""
                        UPDATE skill SET title = :title, summary = :summary, level = :level, trust = :trust, status = :status, editors_pick = :pick, security_focused = :security, owner_id = :owner
                        WHERE id = :id""")
                .param("title", e.title()).param("summary", e.summary()).param("level", e.level()).param("trust", e.trust()).param("status", e.status()).param("pick", e.editorsPick())
                .param("security", e.securityFocused()).param("owner", ownerId, java.sql.Types.BIGINT).param("id", id).update();
        classify(id, e.categories(), e.technologies(), e.domains(), e.tags());
    }

    public void setEditorsPick(String slug, boolean pick) { jdbc.sql("UPDATE skill SET editors_pick = :pick WHERE slug = :slug").param("pick", pick).param("slug", slug).update(); }
    public void hide(long id) { jdbc.sql("UPDATE skill SET status = 'HIDDEN' WHERE id = :id").param("id", id).update(); }
}
