package io.github.nitesh123nits.offerready.progress;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface ProgressRepository extends JpaRepository<ProgressItem, Long> {

    List<ProgressItem> findByUserIdAndQuestionIdIn(long userId, Collection<String> questionIds);

    List<ProgressItem> findByUserIdAndSyncedAtGreaterThanEqual(long userId, long since);
}
