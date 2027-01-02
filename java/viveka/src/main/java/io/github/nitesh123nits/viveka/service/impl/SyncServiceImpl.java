package io.github.nitesh123nits.viveka.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import io.github.nitesh123nits.viveka.dto.AttemptDto;
import io.github.nitesh123nits.viveka.dto.EntryDto;
import io.github.nitesh123nits.viveka.dto.SyncRequest;
import io.github.nitesh123nits.viveka.dto.SyncResponse;
import io.github.nitesh123nits.viveka.exception.ApiException;
import io.github.nitesh123nits.viveka.repository.SyncRepository;
import io.github.nitesh123nits.viveka.repository.SyncRepository.Numbered;
import io.github.nitesh123nits.viveka.service.SyncService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SyncServiceImpl implements SyncService {
    private static final int ATTEMPTS_PER_PAGE = 1_000;
    private static final int ENTRIES_PER_PAGE = 100;
    private static final int MAX_JSON = 300_000;

    private final SyncRepository repository;

    public SyncServiceImpl(SyncRepository repository) { this.repository = repository; }

    @Override
    @Transactional
    public SyncResponse sync(long userId, SyncRequest request) {
        if (!repository.lockUser(userId)) throw new ApiException(HttpStatus.UNAUTHORIZED, "ACCOUNT_GONE", "This account no longer exists");
        for (EntryDto e : request.entries()) checkSize(e.data());
        repository.insertAttempts(userId, request.attempts());
        repository.upsertEntries(userId, request.entries());
        JsonNode learning = mergeLearning(userId, request.learning());

        List<Numbered<AttemptDto>> attempts = repository.attemptsAfter(userId, request.cursor(), ATTEMPTS_PER_PAGE);
        List<Numbered<EntryDto>> entries = repository.entriesAfter(userId, request.cursor(), ENTRIES_PER_PAGE);
        // A full page may hide later rows, so nothing beyond the end of a full page is sent yet.
        long bound = Math.min(endOfFullPage(attempts, ATTEMPTS_PER_PAGE), endOfFullPage(entries, ENTRIES_PER_PAGE));
        boolean more = bound < Long.MAX_VALUE;
        long cursor = more ? bound : Math.max(request.cursor(), Math.max(last(attempts), last(entries)));
        return new SyncResponse(cursor, more, upTo(attempts, bound), upTo(entries, bound), learning);
    }

    private JsonNode mergeLearning(long userId, JsonNode incoming) {
        JsonNode stored = repository.learning(userId).orElseGet(JsonNodeFactory.instance::objectNode);
        if (incoming == null || incoming.isNull()) return stored;
        if (!incoming.isObject()) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_LEARNING", "The learning state must be a JSON object");
        JsonNode merged = LearningMerger.merge(stored, incoming);
        checkSize(merged);
        if (!merged.equals(stored)) repository.saveLearning(userId, merged);
        return merged;
    }

    private static void checkSize(JsonNode node) {
        if (node != null && node.toString().length() > MAX_JSON) throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "TOO_LARGE", "One entry is too large to sync");
    }
    private static <T> long last(List<Numbered<T>> rows) { return rows.isEmpty() ? 0 : rows.getLast().seq(); }
    private static <T> long endOfFullPage(List<Numbered<T>> rows, int size) { return rows.size() < size ? Long.MAX_VALUE : last(rows); }
    private static <T> List<T> upTo(List<Numbered<T>> rows, long bound) { return rows.stream().filter(r -> r.seq() <= bound).map(Numbered::row).toList(); }
}
