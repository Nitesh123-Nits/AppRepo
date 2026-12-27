package io.github.nitesh123nits.penumbra.service.impl;

import io.github.nitesh123nits.penumbra.dto.ArticleRequest;
import io.github.nitesh123nits.penumbra.dto.ArticleSummary;
import io.github.nitesh123nits.penumbra.exception.ApiException;
import io.github.nitesh123nits.penumbra.model.Article;
import io.github.nitesh123nits.penumbra.model.ArticleStatus;
import io.github.nitesh123nits.penumbra.repository.ArticleRepository;
import io.github.nitesh123nits.penumbra.service.ArticleService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class ArticleServiceImpl implements ArticleService {
    private final ArticleRepository articles;

    public ArticleServiceImpl(ArticleRepository articles) { this.articles = articles; }

    @Override
    public List<ArticleSummary> published() { return articles.list(true); }

    @Override
    public Article publishedArticle(String slug) {
        return articles.find(slug).filter(a -> a.status() == ArticleStatus.PUBLISHED).orElseThrow(() -> ApiException.notFound("Article"));
    }

    @Override
    public String export() {
        return articles.published().stream().map(a -> a.source().strip()).collect(Collectors.joining("\n\n", "", "\n"));
    }

    @Override
    public List<ArticleSummary> all() { return articles.list(false); }

    @Override
    public Article any(String slug) { return articles.find(slug).orElseThrow(() -> ApiException.notFound("Article")); }

    @Override
    public Article save(String slug, ArticleRequest request, long editorId) {
        requireSingleMatchingHeading(slug, request.source());
        if (request.version() == 0)
            return articles.insert(slug, request.title(), request.source(), request.status(), editorId)
                    .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "SLUG_TAKEN", "An article with this address already exists"));
        return articles.update(slug, request.title(), request.source(), request.status(), request.version(), editorId)
                .orElseThrow(ArticleServiceImpl::stale);
    }

    @Override
    public void delete(String slug, int version) {
        if (!articles.delete(slug, version)) throw stale();
    }

    /** The full format is validated by the site's own parser. Here we protect the export: one block, filed under its own slug. */
    private static void requireSingleMatchingHeading(String slug, String source) {
        List<String> headings = source.lines().filter(l -> l.startsWith("# ")).toList();
        if (headings.size() != 1 || !headings.getFirst().substring(2).split("\\|")[0].strip().equals(slug))
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_HEADING", "The text must contain one heading line that starts with \"# " + slug + " |\"");
    }

    private static ApiException stale() {
        return new ApiException(HttpStatus.CONFLICT, "STALE_VERSION", "Someone else changed or removed this article. Reload it before saving");
    }
}
