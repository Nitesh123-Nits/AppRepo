package io.github.nitesh123nits.bookshelf.service.impl;

import io.github.nitesh123nits.bookshelf.dto.ProgressItem;
import io.github.nitesh123nits.bookshelf.repository.ProgressRepository;
import io.github.nitesh123nits.bookshelf.service.ProgressService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.Comparator;
import java.util.List;

@Service
public class ProgressServiceImpl implements ProgressService {
    private final ProgressRepository progress;
    private final Clock clock;

    public ProgressServiceImpl(ProgressRepository progress, Clock clock) {
        this.progress = progress;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProgressItem> progress(long userId) {
        return progress.findByUser(userId);
    }

    @Override
    @Transactional
    public List<ProgressItem> sync(long userId, List<ProgressItem> items) {
        long now = clock.millis();
        List<ProgressItem> safe = items.stream()
                // A device whose clock runs ahead must not win every later merge.
                .map(i -> i.updatedAt() <= now ? i : new ProgressItem(i.bookId(), i.chapterId(), i.completed(), i.bookmarked(), now))
                // One lock order for all devices of a user: two concurrent syncs cannot deadlock.
                .sorted(Comparator.comparing(ProgressItem::bookId).thenComparing(ProgressItem::chapterId))
                .toList();
        if (!safe.isEmpty()) progress.mergeNewer(userId, safe);
        return progress.findByUser(userId);
    }
}
