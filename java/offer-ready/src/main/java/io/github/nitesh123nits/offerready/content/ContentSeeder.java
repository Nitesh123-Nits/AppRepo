package io.github.nitesh123nits.offerready.content;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

/**
 * Loads seed/questions.json (generated from the Markdown content by apps/offer-ready/tools/build.mjs) into the
 * content tables. Runs at startup; skips work when the file's checksum matches what was loaded last time.
 */
@Component
public class ContentSeeder {

    private static final Logger log = LoggerFactory.getLogger(ContentSeeder.class);
    static final String SEED = "seed/questions.json";

    private final ObjectMapper json;
    private final ModuleRepository modules;
    private final ChapterRepository chapters;
    private final QuestionRepository questions;
    private final StateRepository state;

    public ContentSeeder(ObjectMapper json, ModuleRepository modules, ChapterRepository chapters,
                         QuestionRepository questions, StateRepository state) {
        this.json = json;
        this.modules = modules;
        this.chapters = chapters;
        this.questions = questions;
        this.state = state;
    }

    /** @return true if the catalogue was (re)loaded, false if it was already current. */
    @Transactional
    public boolean seed() throws IOException {
        byte[] bytes;
        try (InputStream in = new ClassPathResource(SEED).getInputStream()) {
            bytes = in.readAllBytes();
        }
        String checksum = sha256(bytes);
        String current = state.findById(1).map(StateRow::getChecksum).orElse("");
        if (checksum.equals(current)) {
            log.info("Content catalogue is current ({})", checksum.substring(0, 12));
            return false;
        }
        JsonNode root = json.readTree(bytes);

        questions.deleteAllInBatch();
        chapters.deleteAllInBatch();
        modules.deleteAllInBatch();

        List<ModuleRow> m = new ArrayList<>();
        int pos = 0;
        for (JsonNode n : root.path("modules")) {
            m.add(new ModuleRow(n.path("id").asText(), n.path("title").asText(), n.path("long").asText(), pos++));
        }
        modules.saveAllAndFlush(m);

        List<ChapterRow> c = new ArrayList<>();
        pos = 0;
        for (JsonNode n : root.path("chapters")) {
            c.add(new ChapterRow(n.path("id").asText(), n.path("module").asText(), n.path("title").asText(),
                    n.path("blurb").asText(), pos++));
        }
        chapters.saveAllAndFlush(c);

        List<QuestionRow> q = new ArrayList<>();
        pos = 0;
        for (JsonNode n : root.path("questions")) {
            q.add(new QuestionRow(n.path("id").asText(), n.path("module").asText(), n.path("chapter").asText(),
                    n.path("title").asText(), n.path("type").asText(), n.path("level").asText(), n.path("time").asInt(),
                    join(n.path("tags")), join(n.path("lists")), n.path("quick").asText(""), n.path("keyPoints").asText(""), pos++));
        }
        questions.saveAllAndFlush(q);

        state.save(new StateRow(checksum));
        log.info("Loaded content catalogue: {} modules, {} chapters, {} questions", m.size(), c.size(), q.size());
        return true;
    }

    private static String join(JsonNode arr) {
        List<String> out = new ArrayList<>();
        arr.forEach(x -> out.add(x.asText()));
        return String.join(",", out);
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
