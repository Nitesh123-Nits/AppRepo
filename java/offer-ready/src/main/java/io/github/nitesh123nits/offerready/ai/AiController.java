package io.github.nitesh123nits.offerready.ai;

import io.github.nitesh123nits.offerready.auth.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AiController {

    private final AiService ai;

    public AiController(AiService ai) {
        this.ai = ai;
    }

    @GetMapping("/api/ai/status")
    public AiService.Status status() {
        return ai.status();
    }

    @PostMapping("/api/ai/evaluate")
    public AiService.Evaluation evaluate(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AiService.EvaluateRequest req) {
        return ai.evaluate(CurrentUser.id(jwt), req);
    }
}
