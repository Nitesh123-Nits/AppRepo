package io.github.nitesh123nits.kaushal.controller;

import io.github.nitesh123nits.kaushal.dto.FeedbackDto;
import io.github.nitesh123nits.kaushal.dto.SubmissionDto;
import io.github.nitesh123nits.kaushal.service.FeedbackService;
import io.github.nitesh123nits.kaushal.service.SubmissionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** For moderators and administrators (see SecurityConfig). */
@RestController
@RequestMapping("/api/v1/admin")
public class ModerationController {
    private final SubmissionService submissions;
    private final FeedbackService feedback;

    public ModerationController(SubmissionService submissions, FeedbackService feedback) {
        this.submissions = submissions;
        this.feedback = feedback;
    }

    @GetMapping("/submissions")
    List<SubmissionDto.Summary> queue(@RequestParam(defaultValue = "PENDING") String status) { return submissions.queue(status); }

    @GetMapping("/submissions/{id}")
    SubmissionDto.Details submission(@PathVariable long id) { return submissions.forReview(id); }

    @PostMapping("/submissions/{id}/decision")
    SubmissionDto.Summary decide(@AuthenticationPrincipal Jwt jwt, Authentication who, @PathVariable long id, @Valid @RequestBody SubmissionDto.Decide decision) {
        return submissions.decide(MeController.id(jwt), who.getName(), id, decision);
    }

    @GetMapping("/reports")
    List<FeedbackDto.Report> reports(@RequestParam(defaultValue = "OPEN") String status) { return feedback.reports(status); }

    @PostMapping("/reports/{id}/resolution")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void resolve(@AuthenticationPrincipal Jwt jwt, Authentication who, @PathVariable long id, @Valid @RequestBody FeedbackDto.Resolve resolution) { feedback.resolve(MeController.id(jwt), who.getName(), id, resolution); }
}
