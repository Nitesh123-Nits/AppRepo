package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.FeedbackDto;
import io.github.nitesh123nits.kaushal.dto.SkillStats;

import java.util.List;
import java.util.Map;

public interface FeedbackService {
    List<FeedbackDto.Review> reviews(String slug);
    void review(long userId, String slug, FeedbackDto.WriteReview review);
    void deleteReview(String username, String slug);
    void removeReview(String moderator, String slug, String username);
    void report(long userId, String slug, FeedbackDto.WriteReport report);
    List<FeedbackDto.Report> reports(String status);
    void resolve(long userId, String moderator, long reportId, FeedbackDto.Resolve resolution);
    void downloaded(String slug, String version, String address);
    Map<String, SkillStats> stats();
}
