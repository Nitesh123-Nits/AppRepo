package io.github.nitesh123nits.viveka.controller;

import io.github.nitesh123nits.viveka.dto.CoachChatRequest;
import io.github.nitesh123nits.viveka.dto.CoachReply;
import io.github.nitesh123nits.viveka.dto.CoachStatus;
import io.github.nitesh123nits.viveka.dto.ReviewRequest;
import io.github.nitesh123nits.viveka.dto.ReviewResponse;
import io.github.nitesh123nits.viveka.service.CoachService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/coach")
public class CoachController {
    private final CoachService coach;

    public CoachController(CoachService coach) { this.coach = coach; }

    @GetMapping("/status")
    CoachStatus status() { return coach.status(); }

    @PostMapping("/chat")
    CoachReply chat(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CoachChatRequest request) { return coach.chat(Long.parseLong(jwt.getSubject()), request); }

    @PostMapping("/review")
    ReviewResponse review(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ReviewRequest request) { return coach.review(Long.parseLong(jwt.getSubject()), request); }
}
