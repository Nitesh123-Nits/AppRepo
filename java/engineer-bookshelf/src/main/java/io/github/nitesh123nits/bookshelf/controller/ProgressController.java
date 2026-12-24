package io.github.nitesh123nits.bookshelf.controller;

import io.github.nitesh123nits.bookshelf.dto.ProgressSync;
import io.github.nitesh123nits.bookshelf.service.ProgressService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The user always comes from the token, never from the request, so nobody can reach another person's progress. */
@RestController
@RequestMapping("/api/progress")
public class ProgressController {
    private final ProgressService progress;

    public ProgressController(ProgressService progress) { this.progress = progress; }

    @GetMapping
    ProgressSync progress(@AuthenticationPrincipal Jwt jwt) { return new ProgressSync(progress.progress(userId(jwt))); }

    @PutMapping
    ProgressSync sync(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProgressSync request) {
        return new ProgressSync(progress.sync(userId(jwt), request.items()));
    }

    private static long userId(Jwt jwt) { return Long.parseLong(jwt.getSubject()); }
}
