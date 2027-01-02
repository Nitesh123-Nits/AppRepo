package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.SkillDraft;
import io.github.nitesh123nits.kaushal.dto.SubmissionDto;

import java.util.List;

public interface SubmissionService {
    SubmissionDto.Summary submit(long userId, SkillDraft draft);
    SubmissionDto.Summary revise(long userId, long submissionId, SkillDraft draft);
    void withdraw(long userId, long submissionId);
    List<SubmissionDto.Summary> mine(long userId);
    SubmissionDto.Details mine(long userId, long submissionId);
    List<SubmissionDto.Summary> queue(String status);
    SubmissionDto.Details forReview(long submissionId);
    SubmissionDto.Summary decide(long reviewerId, String reviewerName, long submissionId, SubmissionDto.Decide decision);
}
