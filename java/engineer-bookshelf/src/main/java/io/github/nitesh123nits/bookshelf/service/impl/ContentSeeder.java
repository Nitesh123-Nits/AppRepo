package io.github.nitesh123nits.bookshelf.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.bookshelf.model.Book;
import io.github.nitesh123nits.bookshelf.model.Chapter;
import io.github.nitesh123nits.bookshelf.repository.ContentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.StringJoiner;

/** Loads the generated notes into PostgreSQL when their version differs from the one stored. */
@Component
public class ContentSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ContentSeeder.class);
    private static final List<String> SEARCHED = List.of(
            "summary", "depth", "concepts", "principles", "examples", "realWorld", "takeaways", "questions", "revision");

    private final ContentRepository repository;
    private final ObjectMapper json;

    public ContentSeeder(ContentRepository repository, ObjectMapper json) {
        this.repository = repository;
        this.json = json;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws IOException {
        JsonNode library = read("library.json");
        String version = library.path("version").asText();
        repository.lockForSeeding();
        if (repository.findVersion().filter(version::equals).isPresent()) return;

        List<Book> books = new ArrayList<>();
        List<Chapter> chapters = new ArrayList<>();
        for (JsonNode entry : library.path("books")) {
            JsonNode book = read("books/" + entry.path("id").asText() + ".json");
            books.add(new Book(book.path("id").asText(), book.path("position").asInt(), book.path("title").asText(), book.path("subtitle").asText(),
                    book.path("authors").asText(), book.path("edition").asText(), book.path("about").asText(), book.path("color").asText(), book.path("source").asText()));
            int position = 0;
            for (JsonNode c : book.path("chapters")) chapters.add(chapter(book.path("id").asText(), position++, c));
        }
        repository.replaceAll(books, chapters, version);
        log.info("Loaded {} books and {} chapters, content version {}", books.size(), chapters.size(), version);
    }

    private static Chapter chapter(String bookId, int position, JsonNode c) {
        StringJoiner names = new StringJoiner(" "), body = new StringJoiner("\n");
        c.path("concepts").forEach(x -> names.add(x.path("name").asText()));
        SEARCHED.forEach(section -> collectText(c.path(section), body));
        return new Chapter(bookId, c.path("id").asText(), position, c.path("no").asText(), c.path("title").asText(), c.path("part").asText(),
                c.path("minutes").asInt(), c.path("unavailable").asText().isEmpty(), c.toString(), names.toString(), body.toString());
    }

    private static void collectText(JsonNode node, StringJoiner out) {
        if (node.isTextual()) out.add(node.asText().replace("`", "").replace("**", ""));
        else node.forEach(child -> collectText(child, out));
    }

    private JsonNode read(String file) throws IOException {
        try (var in = new ClassPathResource("content/" + file).getInputStream()) {
            return json.readTree(in);
        }
    }
}
