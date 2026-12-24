package io.github.nitesh123nits.bookshelf.controller;

import io.github.nitesh123nits.bookshelf.dto.BookResponse;
import io.github.nitesh123nits.bookshelf.dto.SearchHit;
import io.github.nitesh123nits.bookshelf.service.BookService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Duration;
import java.util.List;

/** Public, read-only content. It changes only with a deployment, so clients may cache it for a while. */
@RestController
@RequestMapping("/api")
public class BookController {
    private static final CacheControl CACHE = CacheControl.maxAge(Duration.ofMinutes(10)).cachePublic();
    private final BookService books;

    public BookController(BookService books) { this.books = books; }

    @GetMapping("/books")
    ResponseEntity<List<BookResponse>> books() { return ResponseEntity.ok().cacheControl(CACHE).body(books.books()); }

    @GetMapping("/books/{bookId}")
    ResponseEntity<BookResponse> book(@PathVariable String bookId) { return ResponseEntity.ok().cacheControl(CACHE).body(books.book(bookId)); }

    @GetMapping("/books/{bookId}/chapters/{chapterId}")
    ResponseEntity<String> chapter(@PathVariable String bookId, @PathVariable String chapterId) {
        return ResponseEntity.ok().cacheControl(CACHE).contentType(MediaType.APPLICATION_JSON).body(books.chapter(bookId, chapterId));
    }

    @GetMapping("/search")
    List<SearchHit> search(@RequestParam("q") @NotBlank @Size(max = 200) String query,
                           @RequestParam(value = "book", required = false) String bookId,
                           @RequestParam(defaultValue = "20") @Min(1) @Max(100) int limit) {
        return books.search(query, bookId, limit);
    }
}
