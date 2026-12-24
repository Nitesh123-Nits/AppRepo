package io.github.nitesh123nits.bookshelf.service.impl;

import io.github.nitesh123nits.bookshelf.dto.BookResponse;
import io.github.nitesh123nits.bookshelf.dto.SearchHit;
import io.github.nitesh123nits.bookshelf.exception.ApiException;
import io.github.nitesh123nits.bookshelf.repository.ContentRepository;
import io.github.nitesh123nits.bookshelf.service.BookService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class BookServiceImpl implements BookService {
    private final ContentRepository content;

    public BookServiceImpl(ContentRepository content) { this.content = content; }

    @Override
    public List<BookResponse> books() {
        var chapters = content.findChapterSummaries();
        return content.findBooks().stream()
                .map(b -> new BookResponse(b.id(), b.position(), b.title(), b.subtitle(), b.authors(), b.edition(),
                        b.about(), b.color(), b.source(), chapters.getOrDefault(b.id(), List.of())))
                .toList();
    }

    @Override
    public BookResponse book(String bookId) {                 // 20 small rows: a dedicated query would gain nothing
        return books().stream().filter(b -> b.id().equals(bookId)).findFirst().orElseThrow(() -> ApiException.notFound("Book"));
    }

    @Override
    public String chapter(String bookId, String chapterId) {
        return content.findChapterContent(bookId, chapterId).orElseThrow(() -> ApiException.notFound("Chapter"));
    }

    @Override
    public List<SearchHit> search(String query, String bookId, int limit) {
        return content.search(query, bookId, limit);
    }
}
