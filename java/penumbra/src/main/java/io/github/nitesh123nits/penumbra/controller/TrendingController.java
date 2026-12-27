package io.github.nitesh123nits.penumbra.controller;

import io.github.nitesh123nits.penumbra.dto.TrendingTopic;
import io.github.nitesh123nits.penumbra.service.TrendingService;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Validated
public class TrendingController {
    private final TrendingService trending;

    public TrendingController(TrendingService trending) { this.trending = trending; }

    @GetMapping("/api/trending")
    List<TrendingTopic> thisWeek() { return trending.thisWeek(); }

    @PostMapping("/api/topics/{slug}/view")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void viewed(@PathVariable @Pattern(regexp = "[a-z0-9-]{1,80}") String slug, @AuthenticationPrincipal Jwt user) { trending.viewed(slug, Long.parseLong(user.getSubject())); }
}
