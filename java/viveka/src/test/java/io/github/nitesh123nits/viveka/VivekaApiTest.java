package io.github.nitesh123nits.viveka;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.viveka.ai.AiClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The whole API on real PostgreSQL. Uses Testcontainers, or an existing empty database given by TEST_DATABASE_URL. */
@SpringBootTest(properties = {"viveka.jwt.secret=test-secret-test-secret-test-secret-1234", "viveka.editor.email=Editor@Example.com",
        "viveka.editor.password=" + VivekaApiTest.PASSWORD, "viveka.ai.api-key=test", "viveka.ai.requests-per-hour=3"})
@AutoConfigureMockMvc
class VivekaApiTest {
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
    @MockitoBean AiClient ai;

    @BeforeEach
    void coachAnswers() { when(ai.complete(any(), any(), anyInt())).thenReturn("What supports that?"); }

    private ResultActions send(MockHttpServletRequestBuilder request, String token, Object body) throws Exception {
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(request);
    }
    private JsonNode read(ResultActions r) throws Exception { return json.readTree(r.andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString()); }
    private String token(String path, String email) throws Exception { return read(send(post("/api/auth/" + path), null, Map.of("email", email, "password", PASSWORD))).get("token").asText(); }
    private String member() throws Exception { return token("register", UUID.randomUUID() + "@example.com"); }
    private JsonNode sync(String token, long cursor, List<?> attempts, List<?> entries, Object learning) throws Exception { return read(send(post("/api/sync"), token, body(cursor, attempts, entries, learning))); }
    private JsonNode pull(String token, long cursor) throws Exception { return sync(token, cursor, List.of(), List.of(), null); }

    private static Map<String, Object> body(long cursor, List<?> attempts, List<?> entries, Object learning) {
        Map<String, Object> m = new HashMap<>(Map.of("cursor", cursor, "attempts", attempts, "entries", entries));
        m.put("learning", learning);
        return m;
    }
    private static Map<String, Object> attempt(String id) {
        return new HashMap<>(Map.of("id", id, "item", "log-ded-1", "kind", "choice", "skill", "logic", "sub", "deductive", "level", 2, "score", 0.55, "ms", 31000, "mode", "daily", "at", "2027-01-02T10:00:00.123Z"));
    }
    private static Map<String, Object> entry(String id, String text, String updated, boolean deleted) {
        return Map.of("id", id, "type", "note", "title", "T", "text", text, "at", "2027-01-02T10:00:00Z", "updated", updated, "deleted", deleted, "data", Map.of("score", 1));
    }
    private static String id() { return UUID.randomUUID().toString(); }

    @Test
    void accountsAreProtected() throws Exception {
        String email = UUID.randomUUID() + "@example.com";
        token("register", email);
        send(post("/api/auth/register"), null, Map.of("email", email.toUpperCase(), "password", PASSWORD)).andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("EMAIL_TAKEN")));
        send(post("/api/auth/register"), null, Map.of("email", "x", "password", "short")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors", hasSize(2)));
        for (int i = 0; i < 8; i++) send(post("/api/auth/login"), null, Map.of("email", email, "password", "wrong password")).andExpect(status().isUnauthorized());
        send(post("/api/auth/login"), null, Map.of("email", email, "password", PASSWORD)).andExpect(status().isTooManyRequests());
        send(post("/api/sync"), null, body(0, List.of(), List.of(), null)).andExpect(status().isUnauthorized());
        send(post("/api/sync"), "not.a.token", body(0, List.of(), List.of(), null)).andExpect(status().isUnauthorized());
    }

    @Test
    void syncIsIdempotentAndReachesOtherDevicesButNotOtherPeople() throws Exception {
        String me = member(), other = member(), a = id();
        long cursor = sync(me, 0, List.of(attempt(a)), List.of(), null).get("cursor").asLong();
        sync(me, 0, List.of(attempt(a)), List.of(), null);
        JsonNode device2 = pull(me, 0);
        assertThat(device2.get("attempts")).hasSize(1);
        assertThat(device2.at("/attempts/0/score").asDouble()).isEqualTo(0.55);
        assertThat(device2.at("/attempts/0/conf").isNull()).isTrue();
        assertThat(device2.at("/attempts/0/at").asText()).isEqualTo("2027-01-02T10:00:00.123Z");
        assertThat(pull(me, cursor).get("attempts")).isEmpty();
        assertThat(pull(other, 0).get("attempts")).isEmpty();
        assertThat(sync(other, 0, List.of(attempt(a)), List.of(), null).get("attempts")).as("the same id from another person is another row").hasSize(1);
    }

    @Test
    void theNewerVersionOfAnEntryWinsAndDeletionsTravel() throws Exception {
        String me = member(), e = id();
        long cursor = sync(me, 0, List.of(), List.of(entry(e, "new", "2027-01-02T12:00:00Z", false)), null).get("cursor").asLong();
        assertThat(sync(me, cursor, List.of(), List.of(entry(e, "old", "2027-01-02T11:00:00Z", false)), null).get("entries")).isEmpty();
        assertThat(pull(me, 0).at("/entries/0/text").asText()).isEqualTo("new");
        assertThat(sync(me, cursor, List.of(), List.of(entry(e, "", "2027-01-02T13:00:00Z", true)), null).at("/entries/0/deleted").asBoolean()).isTrue();
    }

    @Test
    void longHistoriesArriveInPagesWithoutGaps() throws Exception {
        String me = member();
        Set<String> sent = new HashSet<>();
        for (int i = 0; i < 5; i++) {
            List<Object> attempts = new ArrayList<>(), entries = new ArrayList<>();
            for (int j = 0; j < 500; j++) { String x = id(); sent.add(x); attempts.add(attempt(x)); }
            for (int j = 0; j < 60; j++) { String x = id(); sent.add(x); entries.add(entry(x, "t", "2027-01-02T12:00:00Z", false)); }
            sync(me, 0, attempts, entries, null);
        }
        List<String> got = new ArrayList<>();
        long cursor = 0;
        boolean more = true;
        for (int pages = 0; more && pages < 50; pages++) {
            JsonNode r = pull(me, cursor);
            r.get("attempts").forEach(x -> got.add(x.get("id").asText()));
            r.get("entries").forEach(x -> got.add(x.get("id").asText()));
            cursor = r.get("cursor").asLong();
            more = r.get("more").asBoolean();
        }
        assertThat(got).doesNotHaveDuplicates().containsExactlyInAnyOrderElementsOf(sent);
    }

    @Test
    void learningFromTwoDevicesIsJoined() throws Exception {
        String me = member();
        sync(me, 0, List.of(), List.of(), Map.of("lessons", Map.of("level-1.1", "2027-01-05"), "passed", Map.of("level-1", Map.of("score", 0.9)),
                "daily", Map.of("2027-01-02", Map.of("ids", Map.of("logic", "x"), "done", Map.of("logic", 1))), "saved", Map.of("q", Map.of("on", true, "at", "2027-01-01"))));
        JsonNode l = sync(me, 0, List.of(), List.of(), Map.of("lessons", Map.of("level-1.1", "2027-01-03", "level-1.2", "2027-01-04"), "passed", Map.of("level-1", Map.of("score", 0.8)),
                "daily", Map.of("2027-01-02", Map.of("ids", Map.of("logic", "x"), "done", Map.of("bias", 1))), "saved", Map.of("q", Map.of("on", false, "at", "2027-01-02")))).get("learning");
        assertThat(l.at("/lessons/level-1.1").asText()).isEqualTo("2027-01-03");
        assertThat(l.at("/passed/level-1/score").asDouble()).isEqualTo(0.9);
        assertThat(l.at("/daily/2027-01-02/done")).hasSize(2);
        assertThat(l.at("/saved/q/on").asBoolean()).isFalse();
    }

    @Test
    void badDataIsRefused() throws Exception {
        String me = member();
        Map<String, Object> wrong = attempt(id());
        wrong.put("score", 7);
        send(post("/api/sync"), me, body(0, List.of(wrong), List.of(), null)).andExpect(status().isBadRequest());
        send(post("/api/sync"), me, body(0, List.of(), List.of(), List.of(1))).andExpect(status().isBadRequest());
        send(post("/api/sync"), me, body(0, List.of(), List.of(entry(id(), "x".repeat(20_001), "2027-01-02T12:00:00Z", false)), null)).andExpect(status().isBadRequest());
    }

    @Test
    void deletingAnAccountRemovesItsData() throws Exception {
        String me = member();
        sync(me, 0, List.of(attempt(id())), List.of(), null);
        send(delete("/api/account"), me, Map.of("password", "wrong password")).andExpect(status().isForbidden());
        send(delete("/api/account"), me, Map.of("password", PASSWORD)).andExpect(status().isNoContent());
        send(post("/api/sync"), me, body(0, List.of(attempt(id())), List.of(), null)).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code", is("ACCOUNT_GONE")));
    }

    @Test
    void onlyEditorsPublishPacks() throws Exception {
        Map<String, Object> pack = Map.of("title", "Extra", "published", true, "content", Map.of("questions", List.of(Map.of("id", "x-1", "level", 2))));
        send(put("/api/editor/packs/extra"), member(), pack).andExpect(status().isForbidden());
        String editor = token("login", "editor@example.com");
        send(put("/api/editor/packs/extra"), editor, pack).andExpect(jsonPath("$.version", is(1)));
        send(put("/api/editor/packs/extra"), editor, pack).andExpect(jsonPath("$.version", is(2)));
        send(get("/api/content/packs/extra"), null, null).andExpect(jsonPath("$.content.questions[0].id", is("x-1")));
        send(put("/api/editor/packs/draft"), editor, Map.of("title", "D", "published", false, "content", Map.of("labs", List.of()))).andExpect(status().isOk());
        send(get("/api/content/packs/draft"), null, null).andExpect(status().isNotFound());
        send(get("/api/content/packs"), null, null).andExpect(jsonPath("$", hasSize(1)));
        send(put("/api/editor/packs/bad"), editor, Map.of("title", "B", "published", true, "content", Map.of("scripts", List.of()))).andExpect(status().isBadRequest());
        send(delete("/api/editor/packs/extra"), editor, null).andExpect(status().isNoContent());
        send(delete("/api/editor/packs/draft"), editor, null).andExpect(status().isNoContent());
    }

    @Test
    void theCoachUsesItsPromptAndStopsAtTheLimit() throws Exception {
        String me = member();
        Map<String, Object> chat = Map.of("mode", "COACH", "messages", List.of(Map.of("role", "COACH", "text", "Hello"), Map.of("role", "USER", "text", "It will succeed")));
        send(post("/api/coach/chat"), me, chat).andExpect(jsonPath("$.reply", is("What supports that?")));
        verify(ai).complete(contains("Socratic"), argThat(t -> t.size() == 1 && t.getFirst().text().equals("It will succeed")), anyInt());
        send(post("/api/coach/chat"), me, Map.of("mode", "DEBATE", "topic", "Motion", "side", "FOR", "messages", List.of(Map.of("role", "USER", "text", "Yes")))).andExpect(status().isOk());
        verify(ai).complete(contains("You argue against the motion"), any(), anyInt());
        send(post("/api/coach/chat"), me, Map.of("mode", "DEBATE", "messages", List.of(Map.of("role", "USER", "text", "Yes")))).andExpect(status().isBadRequest());   // refused before it counts
        send(post("/api/coach/chat"), me, chat).andExpect(status().isOk());
        send(post("/api/coach/chat"), me, chat).andExpect(status().isTooManyRequests()).andExpect(jsonPath("$.code", is("AI_LIMIT")));
        send(post("/api/coach/chat"), null, chat).andExpect(status().isUnauthorized());
        send(get("/api/coach/status"), null, null).andExpect(jsonPath("$.enabled", is(true)));
    }

    @Test
    void reviewsAreReadFromTheReply() throws Exception {
        Map<String, Object> request = Map.of("task", "T", "answer", "A", "points", List.of("P"));
        when(ai.complete(contains("review a written answer"), any(), anyInt())).thenReturn("Here: {\"summary\":\"S\",\"strengths\":[\"a\",\"b\",\"c\",\"d\"],\"gaps\":[],\"question\":\"Q?\"}");
        send(post("/api/coach/review"), member(), request).andExpect(jsonPath("$.summary", is("S"))).andExpect(jsonPath("$.strengths", hasSize(3)));
        when(ai.complete(contains("review a written answer"), any(), anyInt())).thenReturn("I cannot do that");
        send(post("/api/coach/review"), member(), request).andExpect(status().isBadGateway());
    }

    @Test
    void theWebAppMayCallTheApiAndOthersMayNot() throws Exception {
        mvc.perform(options("/api/sync").header("Origin", "https://nitesh123-nits.github.io").header("Access-Control-Request-Method", "POST")).andExpect(header().string("Access-Control-Allow-Origin", "https://nitesh123-nits.github.io"));
        mvc.perform(options("/api/sync").header("Origin", "https://evil.example").header("Access-Control-Request-Method", "POST")).andExpect(status().isForbidden());
        send(get("/actuator/health"), null, null).andExpect(status().isOk());
    }
}
