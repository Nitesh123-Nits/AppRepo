package io.github.nitesh123nits.penumbra.service;

import io.github.nitesh123nits.penumbra.dto.ArticleRequest;
import io.github.nitesh123nits.penumbra.dto.ArticleSummary;
import io.github.nitesh123nits.penumbra.model.Article;

import java.util.List;

public interface ArticleService {
    List<ArticleSummary> published();
    Article publishedArticle(String slug);
    /** Every published article in the site's content format, ready to be written to a content file. */
    String export();
    List<ArticleSummary> all();
    Article any(String slug);
    Article save(String slug, ArticleRequest request, long editorId);
    void delete(String slug, int version);
}
