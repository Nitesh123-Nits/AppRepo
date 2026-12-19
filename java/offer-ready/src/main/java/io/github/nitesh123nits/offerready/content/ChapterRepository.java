package io.github.nitesh123nits.offerready.content;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChapterRepository extends JpaRepository<ChapterRow, String> {
    List<ChapterRow> findAllByOrderByPositionAsc();
}
