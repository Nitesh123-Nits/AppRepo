package io.github.nitesh123nits.viveka.service.impl;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.Map;
import java.util.TreeMap;
import java.util.function.BinaryOperator;

/**
 * Joins the learning state of two devices, so that neither can overwrite the other: lessons keep the earliest date,
 * assessments the best score, daily plans every finished slot, and saved exercises the latest change.
 * The app does the same in js/core/merge.js.
 */
final class LearningMerger {
    private static final int DAYS_KEPT = 90;

    private LearningMerger() {}

    static ObjectNode merge(JsonNode stored, JsonNode incoming) {
        ObjectNode result = JsonNodeFactory.instance.objectNode();
        result.set("lessons", join(stored.path("lessons"), incoming.path("lessons"), (a, b) -> a.asText().compareTo(b.asText()) <= 0 ? a : b));
        result.set("passed", join(stored.path("passed"), incoming.path("passed"), (a, b) -> a.path("score").asDouble() >= b.path("score").asDouble() ? a : b));
        result.set("saved", join(stored.path("saved"), incoming.path("saved"), (a, b) -> a.path("at").asText().compareTo(b.path("at").asText()) >= 0 ? a : b));
        TreeMap<String, JsonNode> days = new TreeMap<>();
        for (Map.Entry<String, JsonNode> e : join(stored.path("daily"), incoming.path("daily"), LearningMerger::day).properties()) days.put(e.getKey(), e.getValue());
        while (days.size() > DAYS_KEPT) days.pollFirstEntry();
        ObjectNode daily = result.putObject("daily");
        days.forEach(daily::set);
        return result;
    }

    private static ObjectNode join(JsonNode stored, JsonNode incoming, BinaryOperator<JsonNode> choose) {
        ObjectNode out = JsonNodeFactory.instance.objectNode();
        for (Map.Entry<String, JsonNode> e : stored.properties()) out.set(e.getKey(), e.getValue());
        for (Map.Entry<String, JsonNode> e : incoming.properties()) out.set(e.getKey(), out.has(e.getKey()) ? choose.apply(out.get(e.getKey()), e.getValue()) : e.getValue());
        return out;
    }

    private static JsonNode day(JsonNode stored, JsonNode incoming) {
        if (!(stored.deepCopy() instanceof ObjectNode day)) return incoming;
        day.set("done", join(incoming.path("done"), stored.path("done"), (theirs, ours) -> ours));
        return day;
    }
}
