package io.github.nitesh123nits.kaushal.repository;

import io.github.nitesh123nits.kaushal.dto.AdminDto.TagCount;
import io.github.nitesh123nits.kaushal.dto.Taxonomy;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.sql.Array;
import java.sql.SQLException;
import java.util.List;

@Repository
public class TaxonomyRepository {
    private final JdbcClient jdbc;

    public TaxonomyRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    private record CategoryRow(long id, Long parentId, String path, String name, String description) {}

    public Taxonomy load() {
        List<CategoryRow> rows = jdbc.sql("SELECT id, parent_id, path, name, description FROM category ORDER BY position, id").query(CategoryRow.class).list();
        List<Taxonomy.Category> categories = rows.stream().filter(r -> r.parentId() == null).map(top -> new Taxonomy.Category(top.path(), top.name(), top.description(),
                rows.stream().filter(r -> r.parentId() != null && r.parentId() == top.id()).map(r -> new Taxonomy.Child(r.path().substring(r.path().indexOf('/') + 1), r.name())).toList())).toList();
        List<Taxonomy.Technology> technologies = jdbc.sql("SELECT slug, name, kind, aliases FROM technology ORDER BY id")
                .query((rs, n) -> new Taxonomy.Technology(rs.getString(1), rs.getString(2), rs.getString(3), strings(rs.getArray(4)))).list();
        List<Taxonomy.Domain> domains = jdbc.sql("SELECT slug, name, description, aliases FROM domain ORDER BY id")
                .query((rs, n) -> new Taxonomy.Domain(rs.getString(1), rs.getString(2), rs.getString(3), strings(rs.getArray(4)))).list();
        return new Taxonomy(categories, technologies, domains);
    }

    static List<String> strings(Array array) throws SQLException { return array == null ? List.of() : List.of((String[]) array.getArray()); }

    public void upsertCategory(String path, String name, String description, boolean overwrite) {
        int slash = path.indexOf('/');
        Long parent = slash < 0 ? null : jdbc.sql("SELECT id FROM category WHERE path = :path").param("path", path.substring(0, slash)).query(Long.class).optional()
                .orElseThrow(() -> new IllegalArgumentException("The parent category does not exist"));
        jdbc.sql("""
                        INSERT INTO category (parent_id, path, name, description, position)
                        VALUES (:parent, :path, :name, :description, (SELECT coalesce(max(position), 0) + 1 FROM category))
                        ON CONFLICT (path) DO UPDATE SET name = excluded.name, description = excluded.description WHERE :overwrite""")
                .param("parent", parent, java.sql.Types.BIGINT).param("path", path).param("name", name).param("description", description).param("overwrite", overwrite).update();
    }

    public void upsertTechnology(Taxonomy.Technology t, boolean overwrite) {
        jdbc.sql("""
                        INSERT INTO technology (slug, name, kind, aliases) VALUES (:slug, :name, :kind, :aliases)
                        ON CONFLICT (slug) DO UPDATE SET name = excluded.name, kind = excluded.kind, aliases = excluded.aliases WHERE :overwrite""")
                .param("slug", t.slug()).param("name", t.name()).param("kind", t.kind()).param("aliases", t.aliases().toArray(String[]::new)).param("overwrite", overwrite).update();
    }

    public void upsertDomain(Taxonomy.Domain d, boolean overwrite) {
        jdbc.sql("""
                        INSERT INTO domain (slug, name, description, aliases) VALUES (:slug, :name, :description, :aliases)
                        ON CONFLICT (slug) DO UPDATE SET name = excluded.name, description = excluded.description, aliases = excluded.aliases WHERE :overwrite""")
                .param("slug", d.slug()).param("name", d.name()).param("description", d.description()).param("aliases", d.aliases().toArray(String[]::new)).param("overwrite", overwrite).update();
    }

    /** Foreign keys refuse the deletion while a skill or a subcategory still uses the row. */
    public boolean deleteCategory(String path) { return jdbc.sql("DELETE FROM category WHERE path = :path").param("path", path).update() == 1; }
    public boolean deleteTechnology(String slug) { return jdbc.sql("DELETE FROM technology WHERE slug = :slug").param("slug", slug).update() == 1; }
    public boolean deleteDomain(String slug) { return jdbc.sql("DELETE FROM domain WHERE slug = :slug").param("slug", slug).update() == 1; }

    public List<TagCount> tags() {
        return jdbc.sql("SELECT t.slug, count(x.skill_id) AS skills FROM tag t LEFT JOIN skill_tag x ON x.tag_id = t.id GROUP BY t.id ORDER BY skills DESC, t.slug").query(TagCount.class).list();
    }

    /** Moves all skills to the new tag, creating it when needed, and removes the old one. */
    public boolean renameTag(String from, String to) {
        Long old = jdbc.sql("SELECT id FROM tag WHERE slug = :slug").param("slug", from).query(Long.class).optional().orElse(null);
        if (old == null) return false;
        if (from.equals(to)) return true;
        jdbc.sql("INSERT INTO tag (slug) VALUES (:slug) ON CONFLICT DO NOTHING").param("slug", to).update();
        jdbc.sql("INSERT INTO skill_tag (skill_id, tag_id) SELECT x.skill_id, t.id FROM skill_tag x, tag t WHERE x.tag_id = :old AND t.slug = :to ON CONFLICT DO NOTHING").param("old", old).param("to", to).update();
        jdbc.sql("DELETE FROM tag WHERE id = :old").param("old", old).update();
        return true;
    }

    public boolean deleteTag(String slug) { return jdbc.sql("DELETE FROM tag WHERE slug = :slug").param("slug", slug).update() == 1; }

    /** Names from the draft that do not exist, so that the author gets a clear message. */
    public List<String> unknown(List<String> categories, List<String> technologies, List<String> domains) {
        return jdbc.sql("""
                        SELECT 'category ' || x FROM unnest(:categories) x WHERE NOT EXISTS (SELECT 1 FROM category WHERE path = x)
                        UNION ALL SELECT 'technology ' || x FROM unnest(:technologies) x WHERE NOT EXISTS (SELECT 1 FROM technology WHERE slug = x)
                        UNION ALL SELECT 'domain ' || x FROM unnest(:domains) x WHERE NOT EXISTS (SELECT 1 FROM domain WHERE slug = x)""")
                .param("categories", categories.toArray(String[]::new)).param("technologies", technologies.toArray(String[]::new)).param("domains", domains.toArray(String[]::new))
                .query(String.class).list();
    }
}
