package io.github.nitesh123nits.bookshelf;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The whole API on real PostgreSQL: migrations, seeding, search and sync all use its features. */
@SpringBootTest(properties = "bookshelf.jwt.secret=test-secret-test-secret-test-secret-1234")
@AutoConfigureMockMvc
@Testcontainers
class BookshelfApiTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    @Test
    void servesTheTwentyBooksInOrder() throws Exception {
        mvc.perform(get("/api/books")).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(20)))
                .andExpect(jsonPath("$[0].id", is("pragmatic-programmer")))
                .andExpect(jsonPath("$[1].chapters", hasSize(12)));
    }

    @Test
    void servesAChapterWithItsNotes() throws Exception {
        mvc.perform(get("/api/books/ddia/chapters/5")).andExpect(status().isOk())
                .andExpect(jsonPath("$.title", is("Replication")))
                .andExpect(jsonPath("$.questions").isNotEmpty());
    }

    @Test
    void unknownContentIsAProblemDocument() throws Exception {
        mvc.perform(get("/api/books/ddia/chapters/99")).andExpect(status().isNotFound()).andExpect(jsonPath("$.code", is("NOT_FOUND")));
        mvc.perform(get("/api/books/nope")).andExpect(status().isNotFound());
    }

    @Test
    void searchRanksTitlesFirstAndFiltersByBook() throws Exception {
        mvc.perform(get("/api/search").param("q", "transactional sagas")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].chapterTitle", is("Transactional Sagas")));
        JsonNode hits = body(get("/api/search").param("q", "replication").param("book", "ddia"));
        assertThat(hits).isNotEmpty().allSatisfy(h -> assertThat(h.path("bookId").asText()).isEqualTo("ddia"));
        mvc.perform(get("/api/search").param("q", "'; drop table book; --")).andExpect(status().isOk());
        mvc.perform(get("/api/search").param("q", " ")).andExpect(status().isBadRequest());
    }

    @Test
    void progressNeedsAToken() throws Exception {
        mvc.perform(get("/api/progress")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/progress").header("Authorization", "Bearer nonsense")).andExpect(status().isUnauthorized());
    }

    @Test
    void newestChangeWinsWhicheverOrderItArrives() throws Exception {
        String token = register();
        sync(token, item("5", true, false, 2000));
        JsonNode merged = sync(token, item("5", false, true, 1000));           // an older change from another device
        assertThat(merged).hasSize(1);
        assertThat(merged.get(0).path("completed").asBoolean()).isTrue();
        merged = sync(token, item("5", false, true, 3000));
        assertThat(merged.get(0).path("bookmarked").asBoolean()).isTrue();
        assertThat(merged.get(0).path("completed").asBoolean()).isFalse();
    }

    @Test
    void aClockThatRunsAheadIsLimitedToNow() throws Exception {
        JsonNode merged = sync(register(), item("6", true, false, Long.MAX_VALUE));
        assertThat(merged.get(0).path("updatedAt").asLong()).isLessThanOrEqualTo(System.currentTimeMillis());
    }

    @Test
    void usersAreSeparateAndUnknownChaptersIgnored() throws Exception {
        sync(register(), item("1", true, true, 1000));
        assertThat(sync(register(), item("999", true, true, 1000))).isEmpty();
    }

    @Test
    void accountsRejectDuplicatesAndWrongPasswords() throws Exception {
        String email = UUID.randomUUID() + "@example.com";
        auth("register", email, "correct horse").andExpect(status().isCreated());
        auth("register", email.toUpperCase(), "correct horse").andExpect(status().isConflict());
        auth("login", email, "correct horse").andExpect(status().isOk());
        auth("login", email, "wrong password").andExpect(status().isUnauthorized());
        auth("register", "not-an-email", "short").andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors", hasSize(2)));
    }

    private org.springframework.test.web.servlet.ResultActions auth(String action, String email, String password) throws Exception {
        return mvc.perform(post("/api/auth/" + action).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(java.util.Map.of("email", email, "password", password))));
    }

    private String register() throws Exception {
        return json.readTree(auth("register", UUID.randomUUID() + "@example.com", "correct horse").andReturn()
                .getResponse().getContentAsString()).path("accessToken").asText();
    }

    private static String item(String chapter, boolean completed, boolean bookmarked, long at) {
        return "{\"items\":[{\"bookId\":\"ddia\",\"chapterId\":\"%s\",\"completed\":%s,\"bookmarked\":%s,\"updatedAt\":%d}]}"
                .formatted(chapter, completed, bookmarked, at);
    }

    private JsonNode sync(String token, String body) throws Exception {
        return body(put("/api/progress").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON).content(body)).path("items");
    }

    private JsonNode body(MockHttpServletRequestBuilder request) throws Exception {
        return json.readTree(mvc.perform(request).andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }
}
