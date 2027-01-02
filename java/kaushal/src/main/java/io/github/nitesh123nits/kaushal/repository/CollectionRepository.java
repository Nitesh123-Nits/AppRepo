package io.github.nitesh123nits.kaushal.repository;

import io.github.nitesh123nits.kaushal.dto.CollectionDto;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class CollectionRepository {
    private final JdbcClient jdbc;

    public CollectionRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public List<CollectionDto> all() {
        return jdbc.sql("""
                        SELECT c.slug, c.title, c.summary, c.editors_pick,
                               ARRAY(SELECT s.slug FROM collection_skill x JOIN skill s ON s.id = x.skill_id WHERE x.collection_id = c.id AND s.status = 'PUBLISHED' ORDER BY x.position) AS skills
                        FROM collection c ORDER BY c.editors_pick DESC, c.id""")
                .query((rs, n) -> new CollectionDto(rs.getString("slug"), rs.getString("title"), rs.getString("summary"), TaxonomyRepository.strings(rs.getArray("skills")), rs.getBoolean("editors_pick"))).list();
    }

    public Optional<CollectionDto> find(String slug) { return all().stream().filter(c -> c.slug().equals(slug)).findFirst(); }
    public boolean exists(String slug) { return jdbc.sql("SELECT count(*) FROM collection WHERE slug = :slug").param("slug", slug).query(Long.class).single() > 0; }

    /** Returns the number of skills that were found. Call inside a transaction and refuse when some are missing. */
    public int save(CollectionDto c) {
        long id = jdbc.sql("""
                        INSERT INTO collection (slug, title, summary, editors_pick) VALUES (:slug, :title, :summary, :pick)
                        ON CONFLICT (slug) DO UPDATE SET title = excluded.title, summary = excluded.summary, editors_pick = excluded.editors_pick, updated_at = now() RETURNING id""")
                .param("slug", c.slug()).param("title", c.title()).param("summary", c.summary()).param("pick", c.editorsPick()).query(Long.class).single();
        jdbc.sql("DELETE FROM collection_skill WHERE collection_id = :id").param("id", id).update();
        return jdbc.sql("INSERT INTO collection_skill (collection_id, skill_id, position) SELECT :id, s.id, x.position FROM unnest(:skills) WITH ORDINALITY AS x(slug, position) JOIN skill s ON s.slug = x.slug ON CONFLICT DO NOTHING")
                .param("id", id).param("skills", c.skills().toArray(String[]::new)).update();
    }

    public boolean delete(String slug) { return jdbc.sql("DELETE FROM collection WHERE slug = :slug").param("slug", slug).update() == 1; }
}
