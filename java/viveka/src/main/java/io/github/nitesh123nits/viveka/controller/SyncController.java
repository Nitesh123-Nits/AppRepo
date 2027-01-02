package io.github.nitesh123nits.viveka.controller;

import io.github.nitesh123nits.viveka.dto.SyncRequest;
import io.github.nitesh123nits.viveka.dto.SyncResponse;
import io.github.nitesh123nits.viveka.service.SyncService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** The user always comes from the token and never from the request, so nobody can reach another person's data. */
@RestController
public class SyncController {
    private final SyncService sync;

    public SyncController(SyncService sync) { this.sync = sync; }

    @PostMapping("/api/sync")
    SyncResponse sync(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SyncRequest request) { return sync.sync(Long.parseLong(jwt.getSubject()), request); }
}
