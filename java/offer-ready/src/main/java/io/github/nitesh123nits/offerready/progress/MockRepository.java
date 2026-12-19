package io.github.nitesh123nits.offerready.progress;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface MockRepository extends JpaRepository<MockSession, Long> {

    List<MockSession> findByUserIdAndClientIdIn(long userId, Collection<String> clientIds);

    List<MockSession> findByUserIdAndSyncedAtGreaterThanEqual(long userId, long since);

    List<MockSession> findByUserIdOrderByStartedAtDesc(long userId, Pageable page);
}
