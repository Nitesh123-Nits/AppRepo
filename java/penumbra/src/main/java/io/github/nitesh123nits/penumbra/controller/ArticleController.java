package io.github.nitesh123nits.penumbra.controller;

import io.github.nitesh123nits.penumbra.dto.ArticleSummary;
import io.github.nitesh123nits.penumbra.model.Article;
import io.github.nitesh123nits.penumbra.service.ArticleService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Published articles, for anyone. */
@RestController
@RequestMapping("/api/articles")
public class ArticleController {
    private final ArticleService articles;

    public ArticleController(ArticleService articles) { this.articles = articles; }

    @GetMapping
    List<ArticleSummary> list() { return articles.published(); }

    /** Used by {@code npm run content:pull} to bring studio articles into the static site. */
    @GetMapping(value = "/export", produces = MediaType.TEXT_PLAIN_VALUE + ";charset=UTF-8")
    String export() { return articles.export(); }

    @GetMapping("/{slug}")
    Article get(@PathVariable String slug) { return articles.publishedArticle(slug); }
}
