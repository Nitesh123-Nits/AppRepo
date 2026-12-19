package io.github.nitesh123nits.offerready.content;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface QuestionRepository extends JpaRepository<QuestionRow, String> {
    List<QuestionRow> findAllByOrderByPositionAsc();
}
