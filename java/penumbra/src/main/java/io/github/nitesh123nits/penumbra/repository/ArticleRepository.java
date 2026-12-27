package io.github.nitesh123nits.penumbra.repository;

import io.github.nitesh123nits.penumbra.dto.ArticleSummary;
import io.github.nitesh123nits.penumbra.model.Article;
import io.github.nitesh123nits.penumbra.model.ArticleStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ArticleRepository {
    private static final String COLUMNS = "slug, title, source, status, version, updated_at";
    private final JdbcClient jdbc;

    public ArticleRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public List<ArticleSummary> list(boolean publishedOnly) {
        return jdbc.sql("SELECT slug, title, status, version, updated_at FROM article WHERE status = 'PUBLISHED' OR NOT :published ORDER BY title")
                .param("published", publishedOnly).query(ArticleSummary.class).list();
    }

    public List<Article> published() {
        return jdbc.sql("SELECT " + COLUMNS + " FROM article WHERE status = 'PUBLISHED' ORDER BY slug").query(Article.class).list();
    }

    public Optional<Article> find(String slug) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM article WHERE slug = :slug").param("slug", slug).query(Article.class).optional();
    }

    /** Empty when the slug already exists. */
    public Optional<Article> insert(String slug, String title, String source, ArticleStatus status, long editorId) {
        return jdbc.sql("""
                        INSERT INTO article (slug, title, source, status, updated_by) VALUES (:slug, :title, :source, :status, :editor)
                        ON CONFLICT (slug) DO NOTHING
                        RETURNING slug, title, source, status, version, updated_at""")
                .param("slug", slug).param("title", title).param("source", source).param("status", status.name()).param("editor", editorId)
                .query(Article.class).optional();
    }

    /** Empty when someone else saved first: the version check and the write are one atomic statement. */
    public Optional<Article> update(String slug, String title, String source, ArticleStatus status, int version, long editorId) {
        return jdbc.sql("""
                        UPDATE article SET title = :title, source = :source, status = :status, version = version + 1, updated_at = now(), updated_by = :editor
                        WHERE slug = :slug AND version = :version
                        RETURNING slug, title, source, status, version, updated_at""")
                .param("slug", slug).param("title", title).param("source", source).param("status", status.name()).param("version", version).param("editor", editorId)
                .query(Article.class).optional();
    }

    public boolean delete(String slug, int version) {
        return jdbc.sql("DELETE FROM article WHERE slug = :slug AND version = :version").param("slug", slug).param("version", version).update() == 1;
    }
}
