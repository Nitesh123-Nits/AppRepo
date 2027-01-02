package io.github.nitesh123nits.kaushal.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.kaushal.dto.SkillDraft;
import io.github.nitesh123nits.kaushal.dto.SubmissionDto;
import io.github.nitesh123nits.kaushal.exception.ApiException;
import io.github.nitesh123nits.kaushal.model.SkillRow;
import io.github.nitesh123nits.kaushal.model.SubmissionRow;
import io.github.nitesh123nits.kaushal.repository.AuditRepository;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.repository.SubmissionRepository;
import io.github.nitesh123nits.kaushal.service.SkillPublisher;
import io.github.nitesh123nits.kaushal.service.SubmissionService;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;

/** Submitted, perhaps revised, then decided by somebody else. Nothing is public before the decision. */
@Service
public class SubmissionServiceImpl implements SubmissionService {
    private final SubmissionRepository submissions;
    private final SkillRepository skills;
    private final SkillPublisher publisher;
    private final AuditRepository audit;
    private final ObjectMapper json;
    private final Clock clock;

    public SubmissionServiceImpl(SubmissionRepository submissions, SkillRepository skills, SkillPublisher publisher, AuditRepository audit, ObjectMapper json, Clock clock) {
        this.submissions = submissions;
        this.skills = skills;
        this.publisher = publisher;
        this.audit = audit;
        this.json = json;
        this.clock = clock;
    }

    @Override
    @Transactional
    public SubmissionDto.Summary submit(long userId, SkillDraft draft) {
        requireMayChange(userId, draft);
        try {
            return summary(submissions.insert(userId, draft.slug(), draft.version(), draft.title(), write(draft)));
        } catch (DuplicateKeyException e) {
            throw new ApiException(HttpStatus.CONFLICT, "SUBMISSION_OPEN", "Another submission for this skill is waiting for review");
        }
    }

    @Override
    @Transactional
    public SubmissionDto.Summary revise(long userId, long id, SkillDraft draft) {
        SubmissionRow row = ownOpen(userId, id);
        if (!row.slug().equals(draft.slug())) throw new ApiException(HttpStatus.BAD_REQUEST, "SLUG_FIXED", "The id of a submission cannot change");
        requireMayChange(userId, draft);
        submissions.revise(id, draft.version(), draft.title(), write(draft));
        return summary(id);
    }

    @Override
    @Transactional
    public void withdraw(long userId, long id) {
        ownOpen(userId, id);
        submissions.setStatus(id, "WITHDRAWN");
    }

    @Override
    public List<SubmissionDto.Summary> mine(long userId) { return submissions.byAuthor(userId); }

    @Override
    public SubmissionDto.Details mine(long userId, long id) {
        return details(submissions.find(id).filter(r -> r.authorId() == userId).orElseThrow(() -> ApiException.notFound("Submission")));
    }

    @Override
    public List<SubmissionDto.Summary> queue(String status) { return submissions.byStatus(status); }

    @Override
    public SubmissionDto.Details forReview(long id) { return details(submissions.find(id).orElseThrow(() -> ApiException.notFound("Submission"))); }

    @Override
    @Transactional
    public SubmissionDto.Summary decide(long reviewerId, String reviewerName, long id, SubmissionDto.Decide decision) {
        SubmissionRow row = submissions.lock(id).orElseThrow(() -> ApiException.notFound("Submission"));
        if (row.authorId() == reviewerId) throw new ApiException(HttpStatus.FORBIDDEN, "OWN_SUBMISSION", "Somebody else has to review your submission");
        if (!row.status().equals("PENDING")) throw new ApiException(HttpStatus.CONFLICT, "ALREADY_DECIDED", "This submission is not waiting for review");
        if (row.revision() != decision.revision()) throw new ApiException(HttpStatus.CONFLICT, "REVISION_CHANGED", "The author changed the submission. Read it again");
        submissions.addDecision(id, reviewerId, row.revision(), decision.decision(), decision.note());
        submissions.setStatus(id, decision.decision());
        if (decision.decision().equals("APPROVED")) {
            SkillDraft draft = read(row.draft());
            publisher.validate(draft); // the catalogue may have changed since the submission
            SkillRow existing = skills.findRow(row.slug()).orElse(null);
            String trust = existing != null && existing.trust().equals("official") ? "official" : decision.trust() == null ? "reviewed" : decision.trust();
            publisher.publish(draft, trust, row.authorId(), reviewerId, OffsetDateTime.now(clock));
        }
        audit.record(reviewerName, "submission." + decision.decision().toLowerCase(), row.slug() + "@" + row.version(), decision.note());
        return summary(id);
    }

    /** New skills are open to everyone. An existing skill can be changed by its owner only. */
    private void requireMayChange(long userId, SkillDraft draft) {
        if (!draft.format().equals("standard")) throw new ApiException(HttpStatus.BAD_REQUEST, "FORMAT", "Submissions use the standard format");
        skills.findRow(draft.slug()).ifPresent(s -> {
            if (s.ownerId() == null || s.ownerId() != userId) throw new ApiException(HttpStatus.CONFLICT, "SLUG_TAKEN", "A skill with this id exists and belongs to somebody else. Report a problem there, or choose another id");
        });
        publisher.validate(draft);
    }

    private SubmissionRow ownOpen(long userId, long id) {
        SubmissionRow row = submissions.lock(id).filter(r -> r.authorId() == userId).orElseThrow(() -> ApiException.notFound("Submission"));
        if (!row.isOpen()) throw new ApiException(HttpStatus.CONFLICT, "CLOSED", "This submission is closed");
        return row;
    }

    private SubmissionDto.Details details(SubmissionRow row) {
        String current = skills.findRow(row.slug()).map(SkillRow::currentVersion).orElse(null);
        return new SubmissionDto.Details(summary(row.id()), read(row.draft()), submissions.decisions(row.id()), current == null ? List.of() : skills.files(row.slug(), current));
    }

    private SubmissionDto.Summary summary(long id) { return submissions.summary(id).orElseThrow(() -> ApiException.notFound("Submission")); }

    private String write(SkillDraft draft) {
        try {
            return json.writeValueAsString(draft);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private SkillDraft read(String draft) {
        try {
            return json.readValue(draft, SkillDraft.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("A stored draft could not be read", e);
        }
    }
}
