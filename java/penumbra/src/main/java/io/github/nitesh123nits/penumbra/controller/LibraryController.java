package io.github.nitesh123nits.penumbra.controller;

import io.github.nitesh123nits.penumbra.dto.LibraryPayload;
import io.github.nitesh123nits.penumbra.service.LibraryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/library")
public class LibraryController {
    private final LibraryService libraries;

    public LibraryController(LibraryService libraries) { this.libraries = libraries; }

    @GetMapping
    LibraryPayload load(@AuthenticationPrincipal Jwt user) { return new LibraryPayload(libraries.load(Long.parseLong(user.getSubject()))); }

    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void save(@AuthenticationPrincipal Jwt user, @Valid @RequestBody LibraryPayload body) { libraries.save(Long.parseLong(user.getSubject()), body.library()); }
}
