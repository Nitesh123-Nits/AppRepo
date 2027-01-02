package io.github.nitesh123nits.kaushal.service.impl;

import io.github.nitesh123nits.kaushal.dto.FeedbackDto;
import io.github.nitesh123nits.kaushal.dto.SkillStats;
import io.github.nitesh123nits.kaushal.exception.ApiException;
import io.github.nitesh123nits.kaushal.model.SkillRow;
import io.github.nitesh123nits.kaushal.repository.AuditRepository;
import io.github.nitesh123nits.kaushal.repository.FeedbackRepository;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.service.FeedbackService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

@Service
public class FeedbackServiceImpl implements FeedbackService {
    private final FeedbackRepository feedback;
    private final SkillRepository skills;
    private final AuditRepository audit;
    private final SecretKey key;
    private final Clock clock;

    public FeedbackServiceImpl(FeedbackRepository feedback, SkillRepository skills, AuditRepository audit, SecretKey key, Clock clock) {
        this.feedback = feedback;
        this.skills = skills;
        this.audit = audit;
        this.key = key;
        this.clock = clock;
    }

    @Override
    public List<FeedbackDto.Review> reviews(String slug) { return feedback.reviews(published(slug).id()); }

    @Override
    public void review(long userId, String slug, FeedbackDto.WriteReview r) {
        SkillRow skill = published(slug);
        if (skill.ownerId() != null && skill.ownerId() == userId) throw new ApiException(HttpStatus.FORBIDDEN, "OWN_SKILL", "You cannot rate your own skill");
        feedback.saveReview(skill.id(), userId, r.rating(), r.body().trim(), skill.currentVersion());
    }

    @Override
    public void deleteReview(String username, String slug) {
        if (!feedback.deleteReview(published(slug).id(), username)) throw ApiException.notFound("Review");
    }

    @Override
    @Transactional
    public void removeReview(String moderator, String slug, String username) {
        deleteReview(username, slug);
        audit.record(moderator, "review.removed", slug, "by " + username);
    }

    @Override
    public void report(long userId, String slug, FeedbackDto.WriteReport r) { feedback.addReport(published(slug).id(), userId, r.reason(), r.details().trim()); }

    @Override
    public List<FeedbackDto.Report> reports(String status) { return feedback.reports(status); }

    @Override
    @Transactional
    public void resolve(long userId, String moderator, long reportId, FeedbackDto.Resolve r) {
        long skillId = feedback.resolveReport(reportId, r.status(), r.resolution(), userId).orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "CLOSED", "This report does not exist or was closed already"));
        if (r.hideSkill()) skills.hide(skillId);
        audit.record(moderator, "report." + r.status().toLowerCase(), "report " + reportId, r.resolution() + (r.hideSkill() ? " (skill hidden)" : ""));
    }

    /** The address is used only inside a keyed hash that changes every day, so it cannot be recovered or followed over time. */
    @Override
    public void downloaded(String slug, String version, String address) {
        LocalDate day = LocalDate.now(clock.withZone(ZoneOffset.UTC));
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            byte[] hash = mac.doFinal(("download|" + day + "|" + address).getBytes(StandardCharsets.UTF_8));
            feedback.addDownload(slug, version, day, HexFormat.of().formatHex(hash, 0, 12));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public Map<String, SkillStats> stats() { return feedback.stats(); }

    private SkillRow published(String slug) { return skills.findRow(slug).filter(s -> s.status().equals("PUBLISHED")).orElseThrow(() -> ApiException.notFound("Skill")); }
}
