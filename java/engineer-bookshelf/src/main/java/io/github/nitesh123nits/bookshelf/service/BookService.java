package io.github.nitesh123nits.bookshelf.service;

import io.github.nitesh123nits.bookshelf.dto.BookResponse;
import io.github.nitesh123nits.bookshelf.dto.SearchHit;

import java.util.List;

public interface BookService {
    List<BookResponse> books();
    BookResponse book(String bookId);
    /** The chapter's notes as a JSON document. */
    String chapter(String bookId, String chapterId);
    List<SearchHit> search(String query, String bookId, int limit);
}
