package com.example.feed;

import java.util.Comparator;
import java.util.List;
import java.util.function.LongPredicate;
import java.util.stream.LongStream;
import java.util.stream.Stream;

/** Post ids sort by time. The cursor is the last id of the previous page. */
public final class FeedMerge {
    public record Page(List<Long> postIds, Long nextCursor) {}

    private FeedMerge() {}

    /**
     * @param stored  ids written by fan-out, all below the cursor
     * @param pulled  recent ids of each followed large account, all below the cursor
     * @param visible the check at read time: not deleted, not blocked, allowed to see
     */
    public static Page merge(List<Long> stored, List<List<Long>> pulled, LongPredicate visible, int size) {
        List<Long> candidates = Stream.concat(stored.stream(), pulled.stream().flatMap(List::stream))
                .distinct().sorted(Comparator.reverseOrder()).toList();
        List<Long> page = candidates.stream().filter(visible::test).limit(size).toList();
        return new Page(page, page.size() < size ? null : page.getLast());
    }

    /** Inserts per day caused by fan-out on write; compare it with what the feed store can take. */
    public static long dailyFanOut(LongStream followersOfEachPostAuthor, long pullLimit) {
        return followersOfEachPostAuthor.filter(f -> f <= pullLimit).sum();
    }
}
