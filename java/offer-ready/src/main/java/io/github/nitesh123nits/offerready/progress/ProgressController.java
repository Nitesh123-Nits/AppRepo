package io.github.nitesh123nits.offerready.progress;

import io.github.nitesh123nits.offerready.auth.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class ProgressController {

    private final ProgressService service;

    public ProgressController(ProgressService service) {
        this.service = service;
    }

    @PostMapping("/api/progress/sync")
    public ProgressDtos.SyncResponse sync(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProgressDtos.SyncRequest req) {
        long userId = CurrentUser.id(jwt);
        try {
            return service.sync(userId, req);
        } catch (DataIntegrityViolationException concurrentFirstInsert) {
            // Two devices inserted the same (user, question) row at once: the retry sees the other row and merges.
            return service.sync(userId, req);
        }
    }

    @GetMapping("/api/mocks")
    public List<ProgressDtos.Mock> mocks(@AuthenticationPrincipal Jwt jwt, @RequestParam(defaultValue = "20") int limit) {
        return service.recentMocks(CurrentUser.id(jwt), limit);
    }
}
