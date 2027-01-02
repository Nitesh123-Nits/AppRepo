package io.github.nitesh123nits.kaushal;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import io.github.nitesh123nits.kaushal.dto.SkillDraft.PackageFile;
import io.github.nitesh123nits.kaushal.repository.SkillRepository;
import io.github.nitesh123nits.kaushal.service.LibrarySeeder;
import io.github.nitesh123nits.kaushal.service.SkillQualityChecker;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.zip.ZipInputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The whole API on real PostgreSQL. Uses Testcontainers, or an existing empty database given by TEST_DATABASE_URL. */
@SpringBootTest(properties = {"kaushal.jwt.secret=test-secret-test-secret-test-secret-1234", "kaushal.admin.email=Admin@Example.com", "kaushal.admin.password=" + KaushalApiTest.PASSWORD,
        "kaushal.limits.auth=10000", "kaushal.limits.write=10000", "kaushal.limits.read=10000"})
@AutoConfigureMockMvc
class KaushalApiTest {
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
    @Autowired JdbcClient jdbc;
    @Autowired LibrarySeeder seeder;
    @Autowired SkillRepository skills;
    @Autowired SkillQualityChecker quality;

    private ResultActions send(MockHttpServletRequestBuilder request, String token, Object body) throws Exception {
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(request);
    }
    private JsonNode read(ResultActions r) throws Exception { return json.readTree(r.andExpect(status().is2xxSuccessful()).andReturn().getResponse().getContentAsString()); }

    private record Person(String name, String token) {}
    private Person member() throws Exception {
        String name = "user-" + UUID.randomUUID().toString().substring(0, 8);
        return new Person(name, read(send(post("/api/v1/auth/register"), null, Map.of("username", name, "email", name + "@example.com", "password", PASSWORD))).get("token").asText());
    }
    private Person admin() throws Exception { return new Person("admin", read(send(post("/api/v1/auth/login"), null, Map.of("email", "admin@example.com", "password", PASSWORD))).get("token").asText()); }
    private Person moderator() throws Exception {
        Person p = member();
        send(put("/api/v1/admin/users/" + p.name() + "/role"), admin().token(), Map.of("role", "MODERATOR")).andExpect(status().isNoContent());
        return p;
    }

    /** A complete, valid skill made from an official one. */
    private ObjectNode draft(String slug, String version) throws Exception {
        JsonNode source = read(send(get("/api/v1/skills/rate-limiting"), null, null));
        ObjectNode d = json.createObjectNode().put("slug", slug).put("title", "Test skill " + slug).put("summary", "A skill for tests").put("level", "beginner").put("version", version).put("changelog", "First");
        d.putArray("categories").add("backend/api");
        d.putArray("technologies").add("java");
        d.putArray("tags").add("testing");
        var files = d.putArray("files");
        for (JsonNode f : source.get("files")) files.addObject().put("path", f.get("path").asText()).put("content", f.get("content").asText().replace("name: rate-limiting", "name: " + slug));
        return d;
    }
    private static String slug() { return "test-" + UUID.randomUUID().toString().substring(0, 8); }
    private long submit(Person p, ObjectNode draft) throws Exception { return read(send(post("/api/v1/me/submissions"), p.token(), draft)).get("id").asLong(); }
    private ResultActions decide(Person who, long id, int revision, String decision) throws Exception {
        return send(post("/api/v1/admin/submissions/" + id + "/decision"), who.token(), Map.of("revision", revision, "decision", decision, "note", "Checked"));
    }

    // The official library ------------------------------------------------------------------------------------------

    @Test
    void theLibraryIsSeededOnceAndEverySkillMeetsTheStandard() throws Exception {
        JsonNode page = read(send(get("/api/v1/skills?trust=official&size=100"), null, null));
        assertThat(page.get("total").asInt()).isGreaterThanOrEqualTo(60);
        assertThat(seeder.seed()).isZero();
        for (JsonNode s : page.get("items")) {
            List<PackageFile> files = skills.files(s.get("slug").asText(), s.get("version").asText());
            assertThat(quality.check(s.get("slug").asText(), files, s.get("format").asText())).as(s.get("slug").asText()).isEmpty();
            assertThat(s.get("description").asText()).isNotBlank();
        }
    }

    @Test
    void searchFindsPartsOfWordsOtherNamesAndTypingMistakes() throws Exception {
        for (var c : Map.of("idemp", "idempotent-apis", "k8s", "kubernetes-workloads", "postgres index", "postgresql-engineering", "Rate Limitin", "rate-limiting", "prompt injection", "llm-security").entrySet())
            mvc.perform(get("/api/v1/skills").param("q", c.getKey())).andExpect(status().isOk()).andExpect(jsonPath("$.items[*].slug", hasItem(c.getValue())));
        mvc.perform(get("/api/v1/skills").param("q", "kafka")).andExpect(jsonPath("$.items[0].slug", is("kafka-messaging")));
        mvc.perform(get("/api/v1/skills").param("q", "zzqqxx")).andExpect(jsonPath("$.total", is(0)));
        mvc.perform(get("/api/v1/skills").param("q", "'; DROP TABLE skill; -- & | ! ( :*")).andExpect(status().isOk());
    }

    @Test
    void filtersCombineAndEverySortWorks() throws Exception {
        JsonNode page = read(mvc.perform(get("/api/v1/skills?category=java-spring&technology=spring-boot&securityFocused=true&size=100")));
        assertThat(page.get("items")).isNotEmpty().allSatisfy(s -> {
            assertThat(s.get("securityFocused").asBoolean()).isTrue();
            assertThat(s.get("categories").toString()).contains("java-spring/");
        });
        for (String sort : List.of("relevance", "updated", "title", "downloads", "trending", "rating", "nonsense")) mvc.perform(get("/api/v1/skills?q=java&domain=&updatedSince=2026-01-01&sort=" + sort)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/skills?size=101")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/skills?updatedSince=yesterday")).andExpect(status().isBadRequest());
    }

    @Test
    void packagesAreCompleteAndADownloadCountsOncePerVisitorAndDay() throws Exception {
        for (int i = 0; i < 3; i++) mvc.perform(get("/api/v1/skills/terraform-aws/package.zip")).andExpect(status().isOk()).andExpect(header().string("Content-Disposition", "attachment; filename=\"terraform-aws-1.0.0.zip\""));
        send(post("/api/v1/skills/terraform-aws/downloads"), null, Map.of("version", "1.0.0")).andExpect(status().isNoContent());
        send(post("/api/v1/skills/terraform-aws/downloads"), null, Map.of("version", "9.9.9")).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/stats")).andExpect(jsonPath("$['terraform-aws'].downloads", is(1))).andExpect(jsonPath("$['terraform-aws'].week", is(1)));
        assertThat(names(mvc.perform(get("/api/v1/skills/bundle.zip?slugs=terraform-aws,rate-limiting")).andReturn().getResponse().getContentAsByteArray())).contains("terraform-aws/SKILL.md", "rate-limiting/examples/token-bucket.lua");
        assertThat(names(mvc.perform(get("/api/v1/collections/secure-fintech/package.zip")).andReturn().getResponse().getContentAsByteArray())).contains("financial-transactions/SKILL.md", "banking-backend/SKILL.md");
        mvc.perform(get("/api/v1/skills/terraform-aws/raw")).andExpect(content().string(org.hamcrest.Matchers.startsWith("---\nname: terraform-aws\n")));
        mvc.perform(get("/api/v1/skills/does-not-exist")).andExpect(status().isNotFound()).andExpect(jsonPath("$.code", is("NOT_FOUND")));
        mvc.perform(get("/api/v1/skills/terraform-aws?version=9.9.9")).andExpect(status().isNotFound());
    }
    private static TreeSet<String> names(byte[] zip) throws Exception {
        TreeSet<String> names = new TreeSet<>();
        try (ZipInputStream in = new ZipInputStream(new ByteArrayInputStream(zip))) {
            for (var e = in.getNextEntry(); e != null; e = in.getNextEntry()) names.add(e.getName());
        }
        return names;
    }

    // Accounts ------------------------------------------------------------------------------------------------------

    @Test
    void anAccountCanSignInChangeItsPasswordAndBeDeleted() throws Exception {
        Person p = member();
        send(post("/api/v1/auth/register"), null, Map.of("username", p.name(), "email", "other@example.com", "password", PASSWORD)).andExpect(status().isConflict());
        send(post("/api/v1/auth/register"), null, Map.of("username", "official", "email", "x@example.com", "password", PASSWORD)).andExpect(status().isConflict());
        send(post("/api/v1/auth/register"), null, Map.of("username", "Bad Name", "email", "nope", "password", "short")).andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors.length()", is(3)));
        String fresh = read(send(put("/api/v1/me/password"), p.token(), Map.of("current", PASSWORD, "next", "another long password"))).get("token").asText();
        send(get("/api/v1/me"), p.token(), null).andExpect(status().isUnauthorized()); // the old session has ended
        send(get("/api/v1/me"), fresh, null).andExpect(jsonPath("$.role", is("MEMBER")));
        send(put("/api/v1/me"), fresh, Map.of("displayName", "Asha", "bio", "Hi", "website", "javascript:alert(1)")).andExpect(status().isBadRequest());
        send(put("/api/v1/me"), fresh, Map.of("displayName", "Asha", "bio", "Hi", "website", "https://example.com")).andExpect(status().isOk());
        mvc.perform(get("/api/v1/users/" + p.name())).andExpect(jsonPath("$.displayName", is("Asha"))).andExpect(jsonPath("$.email").doesNotExist());
        send(delete("/api/v1/me"), fresh, Map.of("password", "wrong")).andExpect(status().isForbidden());
        send(delete("/api/v1/me"), fresh, Map.of("password", "another long password")).andExpect(status().isNoContent());
        send(get("/api/v1/me"), fresh, null).andExpect(status().isUnauthorized());
    }

    @Test
    void rolesAreCheckedOnEveryRequest() throws Exception {
        Person member = member(), moderator = moderator();
        for (String path : List.of("/api/v1/admin/submissions", "/api/v1/admin/reports", "/api/v1/admin/analytics", "/api/v1/admin/users", "/api/v1/admin/audit", "/api/v1/admin/tags", "/api/v1/admin/skills")) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
            send(get(path), member.token(), null).andExpect(status().isForbidden());
            send(get(path), admin().token(), null).andExpect(status().isOk());
        }
        send(get("/api/v1/admin/submissions"), moderator.token(), null).andExpect(status().isOk());
        send(get("/api/v1/admin/users"), moderator.token(), null).andExpect(status().isForbidden());
        send(put("/api/v1/admin/users/admin/role"), admin().token(), Map.of("role", "MEMBER")).andExpect(status().isForbidden());
        send(put("/api/v1/admin/users/" + moderator.name() + "/role"), admin().token(), Map.of("role", "MEMBER")).andExpect(status().isNoContent());
        send(get("/api/v1/admin/submissions"), moderator.token(), null).andExpect(status().isForbidden()); // at once, with the same token
        mvc.perform(get("/api/v1/skills").header("Authorization", "Bearer nonsense")).andExpect(status().isUnauthorized());
    }

    // Contributions -------------------------------------------------------------------------------------------------

    @Test
    void aSubmissionIsPrivateUntilSomebodyElseApprovesIt() throws Exception {
        Person author = member(), moderator = moderator(), stranger = member();
        String slug = slug();
        long id = submit(author, draft(slug, "1.0.0"));
        mvc.perform(get("/api/v1/skills/" + slug)).andExpect(status().isNotFound());
        send(get("/api/v1/me/submissions/" + id), stranger.token(), null).andExpect(status().isNotFound());
        send(post("/api/v1/me/submissions"), stranger.token(), draft(slug, "1.0.0")).andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("SUBMISSION_OPEN")));

        decide(moderator, id, 1, "CHANGES_REQUESTED").andExpect(status().isOk());
        send(get("/api/v1/me/submissions/" + id), author.token(), null).andExpect(jsonPath("$.history[0].note", is("Checked"))).andExpect(jsonPath("$.submission.status", is("CHANGES_REQUESTED")));
        send(put("/api/v1/me/submissions/" + id), author.token(), draft(slug, "1.0.0").put("title", "Better title")).andExpect(jsonPath("$.revision", is(2)));
        decide(moderator, id, 1, "APPROVED").andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("REVISION_CHANGED")));
        decide(moderator, id, 2, "APPROVED").andExpect(status().isOk());
        mvc.perform(get("/api/v1/skills/" + slug)).andExpect(jsonPath("$.skill.title", is("Better title"))).andExpect(jsonPath("$.skill.trust", is("reviewed"))).andExpect(jsonPath("$.skill.maintainer", is(author.name())));
        decide(moderator, id, 2, "REJECTED").andExpect(status().isConflict());
        send(get("/api/v1/admin/audit"), admin().token(), null).andExpect(jsonPath("$[*].target", hasItem(slug + "@1.0.0")));

        // Second version: owner only, and the number must rise as a number.
        send(post("/api/v1/me/submissions"), stranger.token(), draft(slug, "2.0.0")).andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("SLUG_TAKEN")));
        send(post("/api/v1/me/submissions"), author.token(), draft(slug, "1.0.0")).andExpect(jsonPath("$.code", is("VERSION_NOT_NEWER")));
        decide(moderator, submit(author, draft(slug, "1.9.0")), 1, "APPROVED").andExpect(status().isOk());
        decide(moderator, submit(author, draft(slug, "1.10.0")), 1, "APPROVED").andExpect(status().isOk());
        mvc.perform(get("/api/v1/skills/" + slug)).andExpect(jsonPath("$.skill.version", is("1.10.0"))).andExpect(jsonPath("$.versions.length()", is(3)));
        mvc.perform(get("/api/v1/skills/" + slug + "?version=1.0.0")).andExpect(status().isOk());
    }

    @Test
    void nobodyApprovesTheirOwnSubmissionAndTwoReviewersDecideOnce() throws Exception {
        Person author = moderator(), one = moderator(), two = moderator();
        long id = submit(author, draft(slug(), "1.0.0"));
        decide(author, id, 1, "APPROVED").andExpect(status().isForbidden());
        List<Callable<Integer>> both = new ArrayList<>();
        for (Person p : List.of(one, two)) both.add(() -> decide(p, id, 1, "APPROVED").andReturn().getResponse().getStatus());
        try (var pool = Executors.newFixedThreadPool(2)) {
            List<Integer> results = new ArrayList<>();
            for (var f : pool.invokeAll(both)) results.add(f.get());
            assertThat(results).containsExactlyInAnyOrder(200, 409);
        }
    }

    @Test
    void weakOrUnsafeSkillsAreRefusedWithEveryReason() throws Exception {
        Person p = member();
        ObjectNode bad = draft(slug(), "1.0.0");
        ObjectNode skill = (ObjectNode) bad.get("files").get(0);
        skill.put("content", skill.get("content").asText().replace("## Anti-patterns", "## Other").replace("## Scope\n\n", "## Scope\n\n- Write clean code.\n"));
        bad.withArray("files").addObject().put("path", "../../etc/passwd").put("content", "x");
        bad.withArray("files").addObject().put("path", "examples/key.txt").put("content", "AKIAABCDEFGHIJKLMNOP");
        JsonNode problem = json.readTree(send(post("/api/v1/me/submissions"), p.token(), bad).andExpect(status().isUnprocessableEntity()).andReturn().getResponse().getContentAsString());
        assertThat(problem.get("findings").toString()).contains("Anti-patterns", "Too vague", "not allowed", "secret key");
        ObjectNode unknown = draft(slug(), "1.0.0");
        unknown.putArray("categories").add("no/such");
        send(post("/api/v1/me/submissions"), p.token(), unknown).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code", is("UNKNOWN_NAME")));
        send(post("/api/v1/me/submissions"), p.token(), draft(slug(), "1.0")).andExpect(status().isBadRequest());
        send(post("/api/v1/me/submissions"), null, draft(slug(), "1.0.0")).andExpect(status().isUnauthorized());
    }

    // Feedback ------------------------------------------------------------------------------------------------------

    @Test
    void reviewsAndReports() throws Exception {
        Person a = member(), b = member(), moderator = moderator();
        String slug = slug();
        decide(moderator, submit(a, draft(slug, "1.0.0")), 1, "APPROVED").andExpect(status().isOk());
        send(put("/api/v1/skills/" + slug + "/reviews"), a.token(), Map.of("rating", 5, "body", "")).andExpect(status().isForbidden()); // own skill
        send(put("/api/v1/skills/" + slug + "/reviews"), b.token(), Map.of("rating", 6, "body", "")).andExpect(status().isBadRequest());
        for (int rating : new int[] {2, 4}) send(put("/api/v1/skills/" + slug + "/reviews"), b.token(), Map.of("rating", rating, "body", "Useful")).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/skills/" + slug + "/reviews")).andExpect(jsonPath("$.length()", is(1))).andExpect(jsonPath("$[0].rating", is(4)));
        mvc.perform(get("/api/v1/stats")).andExpect(jsonPath("$['" + slug + "'].rating", is(4.0)));
        send(delete("/api/v1/admin/skills/" + slug + "/reviews/" + b.name()), admin().token(), null).andExpect(status().isNoContent());

        send(post("/api/v1/skills/" + slug + "/reports"), b.token(), Map.of("reason", "OUTDATED", "details", "Uses an old API")).andExpect(status().isCreated());
        JsonNode open = read(send(get("/api/v1/admin/reports"), moderator.token(), null));
        long id = 0;
        for (JsonNode r : open) if (r.get("slug").asText().equals(slug)) id = r.get("id").asLong();
        Map<String, Object> resolution = Map.of("status", "RESOLVED", "resolution", "Hidden until fixed", "hideSkill", true);
        send(post("/api/v1/admin/reports/" + id + "/resolution"), moderator.token(), resolution).andExpect(status().isNoContent());
        send(post("/api/v1/admin/reports/" + id + "/resolution"), moderator.token(), resolution).andExpect(status().isConflict());
        mvc.perform(get("/api/v1/skills/" + slug)).andExpect(status().isNotFound());
    }

    // Administration ------------------------------------------------------------------------------------------------

    @Test
    void categoriesTagsAndCollectionsChangeWithoutARelease() throws Exception {
        String admin = admin().token(), tag = "tag-" + UUID.randomUUID().toString().substring(0, 6), slug = slug();
        send(put("/api/v1/admin/categories"), admin, Map.of("path", "games/engines", "name", "Engines", "description", "")).andExpect(status().isBadRequest());
        send(put("/api/v1/admin/categories"), admin, Map.of("path", "games", "name", "Games", "description", "Game development")).andExpect(status().isNoContent());
        send(put("/api/v1/admin/categories"), admin, Map.of("path", "games/engines", "name", "Engines", "description", "")).andExpect(status().isNoContent());
        ObjectNode d = draft(slug, "1.0.0");
        d.putArray("categories").add("games/engines");
        d.putArray("tags").add(tag);
        send(post("/api/v1/admin/skills"), admin, Map.of("draft", d, "trust", "official")).andExpect(status().isCreated());
        mvc.perform(get("/api/v1/taxonomy")).andExpect(jsonPath("$.categories[?(@.slug == 'games')].children[0].slug", hasItem("engines")));
        mvc.perform(get("/api/v1/skills?category=games")).andExpect(jsonPath("$.total", is(1)));
        send(delete("/api/v1/admin/categories?path=games/engines"), admin, null).andExpect(status().isConflict()).andExpect(jsonPath("$.code", is("IN_USE")));

        send(post("/api/v1/admin/tags/rename"), admin, Map.of("from", tag, "to", "caching")).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/skills?tag=caching")).andExpect(jsonPath("$.items[*].slug", hasItem(slug)));
        send(get("/api/v1/admin/tags"), admin, null).andExpect(jsonPath("$[0].skills", greaterThan(1)));

        Map<String, Object> edit = Map.ofEntries(Map.entry("title", "Edited"), Map.entry("summary", "S"), Map.entry("level", "advanced"), Map.entry("trust", "community"), Map.entry("status", "PUBLISHED"), Map.entry("editorsPick", true),
                Map.entry("securityFocused", false), Map.entry("owner", "admin"), Map.entry("categories", List.of("backend/api")), Map.entry("technologies", List.of("kafka")), Map.entry("domains", List.of()), Map.entry("tags", List.of("x-tag")));
        send(put("/api/v1/admin/skills/" + slug), admin, edit).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/skills/" + slug)).andExpect(jsonPath("$.skill.title", is("Edited"))).andExpect(jsonPath("$.skill.technologies[0]", is("kafka"))).andExpect(jsonPath("$.skill.maintainer", is("admin")));
        send(delete("/api/v1/admin/categories?path=games/engines"), admin, null).andExpect(status().isNoContent());

        send(put("/api/v1/admin/collections"), admin, Map.of("slug", "my-set", "title", "Set", "summary", "S", "skills", List.of(slug, "nope"), "editorsPick", false)).andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/collections")).andExpect(jsonPath("$[?(@.slug == 'my-set')]").isEmpty()); // rolled back
        send(put("/api/v1/admin/collections"), admin, Map.of("slug", "my-set", "title", "Set", "summary", "S", "skills", List.of(slug, "rate-limiting"), "editorsPick", false)).andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/collections")).andExpect(jsonPath("$[?(@.slug == 'my-set')].skills[1]", hasItem("rate-limiting")));
        send(get("/api/v1/admin/analytics"), admin, null).andExpect(jsonPath("$.days.length()", is(30)));
    }

    @Test
    void theAuditLogCannotBeChanged() throws Exception {
        send(put("/api/v1/admin/domains"), admin().token(), Map.of("slug", "gaming", "name", "Gaming", "description", "", "aliases", List.of("games"))).andExpect(status().isNoContent());
        assertThatThrownBy(() -> jdbc.sql("DELETE FROM audit_log").update()).hasMessageContaining("append-only");
    }
}
