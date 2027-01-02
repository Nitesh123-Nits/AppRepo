package io.github.nitesh123nits.viveka.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import io.github.nitesh123nits.viveka.dto.PackRequest;
import io.github.nitesh123nits.viveka.dto.PackResponse;
import io.github.nitesh123nits.viveka.dto.PackSummary;
import io.github.nitesh123nits.viveka.exception.ApiException;
import io.github.nitesh123nits.viveka.repository.PackRepository;
import io.github.nitesh123nits.viveka.service.PackService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Set;

/** Checks the outline of a pack. The app checks every exercise again before it uses one (js/core/pack.js). */
@Service
public class PackServiceImpl implements PackService {
    private static final Set<String> SECTIONS = Set.of("questions", "labs", "sims", "debates", "creative", "scenarios", "loops");
    private static final int MAX_CHARS = 2_000_000;
    private final PackRepository packs;

    public PackServiceImpl(PackRepository packs) { this.packs = packs; }

    @Override public List<PackSummary> published() { return packs.list(true); }
    @Override public List<PackSummary> all() { return packs.list(false); }
    @Override public PackResponse published(String id) { return packs.published(id).orElseThrow(() -> ApiException.notFound("Pack")); }

    @Override
    public int save(String id, PackRequest request, long editorId) {
        if (!id.matches("[a-z0-9-]{1,60}") || id.equals("core")) throw bad("A pack id has 1 to 60 lower-case letters, digits or dashes, and is not \"core\"");
        JsonNode content = request.content();
        if (!content.isObject() || content.isEmpty()) throw bad("The content must be an object with at least one section");
        if (content.toString().length() > MAX_CHARS) throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "TOO_LARGE", "The pack is too large. Split it");
        for (Map.Entry<String, JsonNode> section : content.properties()) {
            String name = section.getKey();
            if (!SECTIONS.contains(name)) throw bad("Unknown section \"" + name + "\"");
            if (!section.getValue().isArray()) throw bad("Section \"" + name + "\" must be a list");
            for (JsonNode item : section.getValue())
                if (!item.path("id").isTextual() || !item.path("level").canConvertToInt()) throw bad("Every exercise in \"" + name + "\" needs an id and a level");
        }
        return packs.save(id, request, editorId);
    }

    @Override
    public void delete(String id) { if (!packs.delete(id)) throw ApiException.notFound("Pack"); }

    private static ApiException bad(String message) { return new ApiException(HttpStatus.BAD_REQUEST, "BAD_PACK", message); }
}
