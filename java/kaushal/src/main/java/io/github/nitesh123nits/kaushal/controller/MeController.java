package io.github.nitesh123nits.kaushal.controller;

import io.github.nitesh123nits.kaushal.dto.AuthDto;
import io.github.nitesh123nits.kaushal.dto.ProfileDto;
import io.github.nitesh123nits.kaushal.dto.SkillDraft;
import io.github.nitesh123nits.kaushal.dto.SubmissionDto;
import io.github.nitesh123nits.kaushal.service.AuthService;
import io.github.nitesh123nits.kaushal.service.ProfileService;
import io.github.nitesh123nits.kaushal.service.SubmissionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** The person always comes from the token and never from the request, so nobody can reach another person's data. */
@RestController
@RequestMapping("/api/v1/me")
public class MeController {
    private final ProfileService profiles;
    private final AuthService auth;
    private final SubmissionService submissions;

    public MeController(ProfileService profiles, AuthService auth, SubmissionService submissions) {
        this.profiles = profiles;
        this.auth = auth;
        this.submissions = submissions;
    }

    @GetMapping
    ProfileDto.Me me(@AuthenticationPrincipal Jwt jwt) { return profiles.me(id(jwt)); }

    @PutMapping
    ProfileDto.Me update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProfileDto.Update request) { return profiles.update(id(jwt), request); }

    @PutMapping("/password")
    AuthDto.Session password(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AuthDto.ChangePassword request) { return auth.changePassword(id(jwt), request); }

    /** Asks for the password again, since this cannot be undone. */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AuthDto.DeleteAccount request) { auth.deleteAccount(id(jwt), request.password()); }

    @GetMapping("/submissions")
    List<SubmissionDto.Summary> submissions(@AuthenticationPrincipal Jwt jwt) { return submissions.mine(id(jwt)); }

    @PostMapping("/submissions")
    @ResponseStatus(HttpStatus.CREATED)
    SubmissionDto.Summary submit(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SkillDraft draft) { return submissions.submit(id(jwt), draft); }

    @GetMapping("/submissions/{submissionId}")
    SubmissionDto.Details submission(@AuthenticationPrincipal Jwt jwt, @PathVariable long submissionId) { return submissions.mine(id(jwt), submissionId); }

    @PutMapping("/submissions/{submissionId}")
    SubmissionDto.Summary revise(@AuthenticationPrincipal Jwt jwt, @PathVariable long submissionId, @Valid @RequestBody SkillDraft draft) { return submissions.revise(id(jwt), submissionId, draft); }

    @DeleteMapping("/submissions/{submissionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void withdraw(@AuthenticationPrincipal Jwt jwt, @PathVariable long submissionId) { submissions.withdraw(id(jwt), submissionId); }

    static long id(Jwt jwt) { return Long.parseLong(jwt.getSubject()); }
}
