package io.github.nitesh123nits.penumbra.controller;

import io.github.nitesh123nits.penumbra.dto.ArticleRequest;
import io.github.nitesh123nits.penumbra.dto.ArticleSummary;
import io.github.nitesh123nits.penumbra.model.Article;
import io.github.nitesh123nits.penumbra.service.ArticleService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** The content studio's API, for the EDITOR role only (see SecurityConfig). */
@RestController
@Validated
@RequestMapping("/api/editor/articles")
public class EditorController {
    private static final String SLUG = "[a-z0-9-]{1,80}";
    private final ArticleService articles;

    public EditorController(ArticleService articles) { this.articles = articles; }

    @GetMapping
    List<ArticleSummary> list() { return articles.all(); }

    @GetMapping("/{slug}")
    Article get(@PathVariable String slug) { return articles.any(slug); }

    @PutMapping("/{slug}")
    Article save(@PathVariable @Pattern(regexp = SLUG) String slug, @Valid @RequestBody ArticleRequest request, @AuthenticationPrincipal Jwt editor) {
        return articles.save(slug, request, Long.parseLong(editor.getSubject()));
    }

    @DeleteMapping("/{slug}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String slug, @RequestParam int version) { articles.delete(slug, version); }
}
