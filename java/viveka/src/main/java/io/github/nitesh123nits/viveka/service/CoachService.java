package io.github.nitesh123nits.viveka.service;

import io.github.nitesh123nits.viveka.dto.CoachChatRequest;
import io.github.nitesh123nits.viveka.dto.CoachReply;
import io.github.nitesh123nits.viveka.dto.CoachStatus;
import io.github.nitesh123nits.viveka.dto.ReviewRequest;
import io.github.nitesh123nits.viveka.dto.ReviewResponse;

public interface CoachService {
    CoachStatus status();
    CoachReply chat(long userId, CoachChatRequest request);
    ReviewResponse review(long userId, ReviewRequest request);
}
