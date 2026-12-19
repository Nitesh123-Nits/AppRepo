package io.github.nitesh123nits.offerready;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** End-to-end API tests on H2 (PostgreSQL mode) with Flyway migrations and the real content seed. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    // ---------- content ----------

    @Test
    void contentCatalogueIsSeededAndBrowsable() throws Exception {
        mvc.perform(get("/api/content/modules"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("dsa"))
                .andExpect(jsonPath("$[0].questionCount").isNumber());
        mvc.perform(get("/api/content/questions/hashmap-internals"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.module").value("java"))
                .andExpect(jsonPath("$.quick").isNotEmpty());
        mvc.perform(get("/api/content/questions").param("module", "dsa").param("type", "problem").param("size", "5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(5))
                .andExpect(jsonPath("$.total").isNumber());
    }

    @Test
    void unknownQuestionIsA404ProblemDetail() throws Exception {
        mvc.perform(get("/api/content/questions/does-not-exist"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void searchFindsQuestionsAcrossModules() throws Exception {
        MvcResult r = mvc.perform(get("/api/search").param("q", "hashmap internals")).andExpect(status().isOk()).andReturn();
        JsonNode hits = json.readTree(r.getResponse().getContentAsString());
        assertThat(hits.get(0).path("id").asText()).isEqualTo("hashmap-internals");
        mvc.perform(get("/api/search").param("q", "kafka consumer lag"))
                .andExpect(jsonPath("$[0].id").value("prod-kafka-consumer-lag"));
    }

    // ---------- auth ----------

    @Test
    void registerLoginAndMe() throws Exception {
        String email = "user-" + UUID.randomUUID() + "@example.com";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", "correct-horse-1", "displayName", "Test"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email.toUpperCase(), "password", "another-pass-1", "displayName", "Dup"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", "wrong-password"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("BAD_CREDENTIALS"));
        String token = login(email, "correct-horse-1");
        mvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void validationErrorsAreReported() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", "not-an-email", "password", "short", "displayName", ""))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.errors.length()").value(3));
    }

    @Test
    void protectedEndpointsNeedAToken() throws Exception {
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/progress/sync").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/me").header("Authorization", "Bearer not-a-jwt")).andExpect(status().isUnauthorized());
    }

    // ---------- sync ----------

    @Test
    void syncMergesByNewestClientTimestampAndIsIdempotentForMocks() throws Exception {
        String token = registerAndLogin();

        JsonNode first = sync(token, 0, List.of(item("two-sum", "done", 1_000), item("no-such-question", "done", 1_000)),
                List.of(mock("m1", "two-sum", 4)));
        assertThat(first.path("accepted").asInt()).isEqualTo(1);
        assertThat(first.path("ignored").asInt()).isEqualTo(1);
        long serverTime = first.path("serverTime").asLong();

        // An older edit from another device must not overwrite the newer one.
        JsonNode stale = sync(token, serverTime, List.of(item("two-sum", "ip", 500)), List.of(mock("m1", "two-sum", 4)));
        assertThat(stale.path("accepted").asInt()).isZero();     // m1 is re-sent too: it must not be stored twice (checked below)

        // A newer edit wins and is returned to the other device.
        JsonNode newer = sync(token, 0, List.of(item("two-sum", "rev", 2_000)), List.of());
        assertThat(newer.path("accepted").asInt()).isEqualTo(1);
        JsonNode twoSum = findItem(newer, "two-sum");
        assertThat(twoSum.path("status").asText()).isEqualTo("rev");
        assertThat(twoSum.path("srsDue").asText()).isEqualTo("2026-12-20");
        assertThat(newer.path("mocks").size()).isEqualTo(1);

        mvc.perform(get("/api/mocks").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].results[0].rating").value(4));
    }

    @Test
    void syncRejectsInvalidStatus() throws Exception {
        String token = registerAndLogin();
        mvc.perform(post("/api/progress/sync").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("since", 0, "items", List.of(item("two-sum", "finished", 1)), "mocks", List.of()))))
                .andExpect(status().isBadRequest());
    }

    // ---------- AI ----------

    @Test
    void aiInterviewerIsOptionalAndReportsDisabled() throws Exception {
        String token = registerAndLogin();
        mvc.perform(get("/api/ai/status").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));
        mvc.perform(post("/api/ai/evaluate").header("Authorization", "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("questionId", "hashmap-internals", "answer", "buckets"))))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("AI_DISABLED"));
    }

    // ---------- helpers ----------

    private String registerAndLogin() throws Exception {
        String email = "u-" + UUID.randomUUID() + "@example.com";
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("email", email, "password", "password-123", "displayName", "U"))))
                .andExpect(status().isCreated());
        return login(email, "password-123");
    }

    private String login(String email, String password) throws Exception {
        MvcResult r = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(r.getResponse().getContentAsString()).path("accessToken").asText();
    }

    private JsonNode sync(String token, long since, List<Map<String, Object>> items, List<Map<String, Object>> mocks) throws Exception {
        MvcResult r = mvc.perform(post("/api/progress/sync").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("since", since, "items", items, "mocks", mocks))))
                .andExpect(status().isOk()).andReturn();
        return json.readTree(r.getResponse().getContentAsString());
    }

    private static Map<String, Object> item(String questionId, String status, long updatedAt) {
        return Map.ofEntries(Map.entry("questionId", questionId), Map.entry("status", status), Map.entry("bookmarked", true),
                Map.entry("difficult", false), Map.entry("note", "n"), Map.entry("srsDue", "2026-12-20"), Map.entry("srsInterval", 1),
                Map.entry("srsEase", 2.5), Map.entry("srsReps", 0), Map.entry("srsLapses", 0), Map.entry("updatedAt", updatedAt));
    }

    private static Map<String, Object> mock(String clientId, String questionId, int rating) {
        return Map.of("clientId", clientId, "kind", "dsa", "startedAt", 1_000,
                "results", List.of(Map.of("questionId", questionId, "rating", rating, "seconds", 600, "pointsHit", 3, "pointsTotal", 4)));
    }

    private static JsonNode findItem(JsonNode res, String questionId) {
        for (JsonNode i : res.path("items")) if (i.path("questionId").asText().equals(questionId)) return i;
        throw new AssertionError("item " + questionId + " not returned");
    }
}
