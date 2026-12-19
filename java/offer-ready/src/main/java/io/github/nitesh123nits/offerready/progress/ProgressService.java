package io.github.nitesh123nits.offerready.progress;

import io.github.nitesh123nits.offerready.content.ContentService;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Two-way sync of progress and mock history.
 * Merge rule: per (user, question) the version with the newest client timestamp wins (last-writer-wins);
 * mock sessions are append-only and deduplicated by their client id, so re-sending is always safe (idempotent).
 */
@Service
public class ProgressService {

    private final ProgressRepository progress;
    private final MockRepository mocks;
    private final ContentService content;
    private final Clock clock;

    public ProgressService(ProgressRepository progress, MockRepository mocks, ContentService content, Clock clock) {
        this.progress = progress;
        this.mocks = mocks;
        this.content = content;
        this.clock = clock;
    }

    @Transactional
    public ProgressDtos.SyncResponse sync(long userId, ProgressDtos.SyncRequest req) {
        long now = clock.millis();

        // Last write per question within this request wins, and unknown questions (newer client content) are skipped.
        Map<String, ProgressDtos.Item> incoming = new LinkedHashMap<>();
        int ignored = 0;
        for (ProgressDtos.Item i : req.items()) {
            if (!content.exists(i.questionId())) { ignored++; continue; }
            incoming.merge(i.questionId(), i, (a, b) -> b.updatedAt() >= a.updatedAt() ? b : a);
        }
        Map<String, ProgressItem> existing = progress.findByUserIdAndQuestionIdIn(userId, incoming.keySet()).stream()
                .collect(Collectors.toMap(ProgressItem::getQuestionId, Function.identity()));
        List<ProgressItem> changed = new ArrayList<>();
        for (ProgressDtos.Item in : incoming.values()) {
            ProgressItem row = existing.getOrDefault(in.questionId(), new ProgressItem(userId, in.questionId()));
            if (row.mergeFrom(in, now)) changed.add(row); else ignored++;
        }
        progress.saveAll(changed);

        Map<String, ProgressDtos.Mock> newMocks = new HashMap<>();
        req.mocks().forEach(m -> newMocks.putIfAbsent(m.clientId(), m));
        mocks.findByUserIdAndClientIdIn(userId, newMocks.keySet()).forEach(s -> newMocks.remove(s.getClientId()));
        mocks.saveAll(newMocks.values().stream().map(m -> new MockSession(userId, m, now)).toList());

        List<ProgressDtos.Item> outItems = progress.findByUserIdAndSyncedAtGreaterThanEqual(userId, req.since()).stream()
                .map(ProgressItem::toDto).toList();
        List<ProgressDtos.Mock> outMocks = mocks.findByUserIdAndSyncedAtGreaterThanEqual(userId, req.since()).stream()
                .map(MockSession::toDto).toList();
        return new ProgressDtos.SyncResponse(outItems, outMocks, now, changed.size(), ignored);
    }

    @Transactional(readOnly = true)
    public List<ProgressDtos.Mock> recentMocks(long userId, int limit) {
        return mocks.findByUserIdOrderByStartedAtDesc(userId, PageRequest.of(0, Math.max(1, Math.min(limit, 100)))).stream()
                .map(MockSession::toDto).toList();
    }
}
