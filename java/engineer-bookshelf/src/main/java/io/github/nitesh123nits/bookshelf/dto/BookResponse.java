package io.github.nitesh123nits.bookshelf.dto;

import java.util.List;

public record BookResponse(String id, int position, String title, String subtitle, String authors, String edition,
                           String about, String color, String source, List<ChapterSummary> chapters) {

    public record ChapterSummary(String id, String no, String title, String part, int minutes, boolean hasNotes) {}
}
