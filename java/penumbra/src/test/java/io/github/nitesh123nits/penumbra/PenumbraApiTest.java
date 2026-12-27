package io.github.nitesh123nits.penumbra;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;

import java.util.Map;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The whole API on real PostgreSQL. Uses Testcontainers, or an existing empty database given by TEST_DATABASE_URL. */
@SpringBootTest(properties = {"penumbra.jwt.secret=test-secret-test-secret-test-secret-1234",
        "penumbra.editor.email=Editor@Example.com", "penumbra.editor.password=" + PenumbraApiTest.PASSWORD})
@AutoConfigureMockMvc
class PenumbraApiTest {
    static final String PASSWORD = "correct horse battery";

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        String url = System.getenv("TEST_DATABASE_URL");
        if (url != null) {
            registry.add("spring.datasource.url", () -> url);
            return;
        }
        PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");
        postgres.start();
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private ResultActions send(MockHttpServletRequestBuilder request, String token, Object body) throws Exception {
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(request);
    }

    private String token(String path, String email, String password) throws Exception {
        return json.readTree(send(post("/api/auth/" + path), null, Map.of("email", email, "password", password))
                .andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString()).get("token").asText();
    }

    private String reader() throws Exception { return token("register", UUID.randomUUID() + "@example.com", PASSWORD); }

    private String editor() throws Exception { return token("login", "editor@example.com", PASSWORD); }

    private static Map<String, Object> article(String slug, String status, int version) {
        return Map.of("title", "A topic", "source", "# " + slug + " | A topic\nsum: Text", "status", status, "version", version);
    }

    @Test
    void signUpAlwaysCreatesAReader() throws Exception {
        Map<String, String> body = Map.of("email", "new@example.com", "password", PASSWORD, "role", "EDITOR");
        send(post("/api/auth/register"), null, body).andExpect(status().isCreated()).andExpect(jsonPath("$.role", is("READER")));
        send(post("/api/auth/register"), null, body).andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("EMAIL_TAKEN")));
    }

    @Test
    void weakPasswordsAreRefused() throws Exception {
        send(post("/api/auth/register"), null, Map.of("email", "weak@example.com", "password", "short")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code", is("VALIDATION_FAILED")));
    }

    @Test
    void repeatedFailuresLockTheAddressForAWhile() throws Exception {
        String email = UUID.randomUUID() + "@example.com";
        token("register", email, PASSWORD);
        for (int i = 0; i < 8; i++)
            send(post("/api/auth/login"), null, Map.of("email", email, "password", "wrong password")).andExpect(status().isUnauthorized());
        send(post("/api/auth/login"), null, Map.of("email", email, "password", PASSWORD)).andExpect(status().isTooManyRequests());
    }

    @Test
    void aLibraryIsPrivateToItsOwner() throws Exception {
        String a = reader(), b = reader();
        send(get("/api/library"), null, null).andExpect(status().isUnauthorized());
        send(get("/api/library"), a, null).andExpect(status().isOk()).andExpect(jsonPath("$.library", nullValue()));
        send(put("/api/library"), a, Map.of("library", Map.of("bookmarks", new String[]{"gaslighting"}))).andExpect(status().isNoContent());
        send(get("/api/library"), a, null).andExpect(jsonPath("$.library.bookmarks[0]", is("gaslighting")));
        send(get("/api/library"), b, null).andExpect(jsonPath("$.library", nullValue()));
        send(put("/api/library"), a, Map.of("library", "text")).andExpect(status().isBadRequest());
    }

    @Test
    void trendingCountsReadersAndNotRefreshes() throws Exception {
        String a = reader(), b = reader(), quiet = "quiet-" + UUID.randomUUID(), popular = "popular-" + UUID.randomUUID();
        for (int i = 0; i < 5; i++) send(post("/api/topics/" + quiet + "/view"), a, null).andExpect(status().isNoContent());
        send(post("/api/topics/" + popular + "/view"), a, null);
        send(post("/api/topics/" + popular + "/view"), b, null);
        send(get("/api/trending"), null, null).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.slug=='" + quiet + "')].readers", hasItem(1)))
                .andExpect(jsonPath("$[?(@.slug=='" + popular + "')].readers", hasItem(2)));
        send(post("/api/topics/Bad_Slug/view"), a, null).andExpect(status().isBadRequest());
        send(post("/api/topics/" + quiet + "/view"), null, null).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyEditorsReachTheStudio() throws Exception {
        send(get("/api/editor/articles"), null, null).andExpect(status().isUnauthorized());
        send(get("/api/editor/articles"), reader(), null).andExpect(status().isForbidden());
        send(put("/api/editor/articles/x"), reader(), article("x", "PUBLISHED", 0)).andExpect(status().isForbidden());
    }

    @Test
    void draftsStayHiddenUntilPublished() throws Exception {
        String editor = editor(), slug = "draft-" + UUID.randomUUID();
        send(put("/api/editor/articles/" + slug), editor, article(slug, "DRAFT", 0)).andExpect(status().isOk()).andExpect(jsonPath("$.version", is(1)));
        send(get("/api/articles/" + slug), null, null).andExpect(status().isNotFound());
        send(get("/api/articles/export"), null, null).andExpect(status().isOk()).andExpect(content().string(not(containsString(slug))));
        send(put("/api/editor/articles/" + slug), editor, article(slug, "PUBLISHED", 1)).andExpect(status().isOk()).andExpect(jsonPath("$.version", is(2)));
        send(get("/api/articles/" + slug), null, null).andExpect(status().isOk());
        send(get("/api/articles/export"), null, null).andExpect(content().string(containsString("# " + slug + " | A topic")));
    }

    @Test
    void anOutdatedSaveOrDeleteIsRefused() throws Exception {
        String editor = editor(), slug = "race-" + UUID.randomUUID();
        send(put("/api/editor/articles/" + slug), editor, article(slug, "DRAFT", 0));
        send(put("/api/editor/articles/" + slug), editor, article(slug, "DRAFT", 0)).andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("SLUG_TAKEN")));
        send(put("/api/editor/articles/" + slug), editor, article(slug, "DRAFT", 1)).andExpect(status().isOk());
        send(put("/api/editor/articles/" + slug), editor, article(slug, "DRAFT", 1)).andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("STALE_VERSION")));
        send(delete("/api/editor/articles/" + slug).param("version", "1"), editor, null).andExpect(status().isConflict());
        send(delete("/api/editor/articles/" + slug).param("version", "2"), editor, null).andExpect(status().isNoContent());
    }

    @Test
    void anArticleMustBeFiledUnderItsOwnSlug() throws Exception {
        send(put("/api/editor/articles/one"), editor(), article("two", "DRAFT", 0)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code", is("BAD_HEADING")));
    }
}
