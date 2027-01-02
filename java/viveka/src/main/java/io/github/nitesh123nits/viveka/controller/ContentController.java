package io.github.nitesh123nits.viveka.controller;

import io.github.nitesh123nits.viveka.dto.PackRequest;
import io.github.nitesh123nits.viveka.dto.PackResponse;
import io.github.nitesh123nits.viveka.dto.PackSummary;
import io.github.nitesh123nits.viveka.service.PackService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/** Reading published packs is public. Everything under /api/editor needs the EDITOR role (see SecurityConfig). */
@RestController
@RequestMapping("/api")
public class ContentController {
    private static final CacheControl CACHE = CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();
    private final PackService packs;

    public ContentController(PackService packs) { this.packs = packs; }

    @GetMapping("/content/packs")
    ResponseEntity<List<PackSummary>> published() { return ResponseEntity.ok().cacheControl(CACHE).body(packs.published()); }

    @GetMapping("/content/packs/{id}")
    ResponseEntity<PackResponse> pack(@PathVariable String id) { return ResponseEntity.ok().cacheControl(CACHE).body(packs.published(id)); }

    @GetMapping("/editor/packs")
    List<PackSummary> all() { return packs.all(); }

    @PutMapping("/editor/packs/{id}")
    Map<String, Integer> save(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @Valid @RequestBody PackRequest request) {
        return Map.of("version", packs.save(id, request, Long.parseLong(jwt.getSubject())));
    }

    @DeleteMapping("/editor/packs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) { packs.delete(id); }
}
