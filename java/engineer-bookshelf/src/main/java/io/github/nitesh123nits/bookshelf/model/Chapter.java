package io.github.nitesh123nits.bookshelf.model;

/** A chapter as stored: {@code content} is the complete notes as JSON, the last two fields feed the search index. */
public record Chapter(String bookId, String id, int position, String no, String title, String part, int minutes,
                      boolean hasNotes, String content, String concepts, String body) {}
