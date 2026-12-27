package io.github.nitesh123nits.penumbra.service.impl;

import io.github.nitesh123nits.penumbra.dto.TrendingTopic;
import io.github.nitesh123nits.penumbra.repository.TopicViewRepository;
import io.github.nitesh123nits.penumbra.service.TrendingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

@Service
public class TrendingServiceImpl implements TrendingService {
    private static final Logger log = LoggerFactory.getLogger(TrendingServiceImpl.class);
    private static final int WINDOW_DAYS = 7;
    private static final int LIMIT = 10;
    private final TopicViewRepository views;
    private final Clock clock;

    public TrendingServiceImpl(TopicViewRepository views, Clock clock) {
        this.views = views;
        this.clock = clock;
    }

    @Override
    public void viewed(String slug, long userId) { views.record(slug, userId, LocalDate.now(clock)); }

    @Override
    public List<TrendingTopic> thisWeek() { return views.top(LocalDate.now(clock).minusDays(WINDOW_DAYS - 1), LIMIT); }

    /** Reading history is personal, so rows are deleted as soon as the trending window no longer needs them. */
    @Scheduled(cron = "0 20 3 * * *")
    void forgetOldViews() { log.info("Deleted {} old topic views", views.deleteBefore(LocalDate.now(clock).minusDays(WINDOW_DAYS))); }
}
