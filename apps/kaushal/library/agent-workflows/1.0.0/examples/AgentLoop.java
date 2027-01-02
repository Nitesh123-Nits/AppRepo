package com.example.agents;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class AgentLoop {
    public enum Risk { READ, REVERSIBLE, IRREVERSIBLE }
    public sealed interface Step permits ToolCall, FinalAnswer {}
    public record ToolCall(String tool, String argumentsJson) implements Step {}
    public record FinalAnswer(String text) implements Step {}
    public record Event(String kind, String content) {}
    public record Outcome(String status, String detail, List<Event> history) {}

    public interface Model { Step next(List<Event> history); }
    public interface Tool { Risk risk(); String run(String argumentsJson); }
    /** Asks a person about this exact call. */
    public interface Approval { boolean granted(ToolCall call); }

    private static final int MAX_REPEATS = 3;
    private final Model model;
    private final Map<String, Tool> tools;
    private final Approval approval;
    private final Clock clock;

    public AgentLoop(Model model, Map<String, Tool> tools, Approval approval, Clock clock) {
        this.model = model;
        this.tools = Map.copyOf(tools);
        this.approval = approval;
        this.clock = clock;
    }

    public Outcome run(String task, int maxSteps, Duration maxTime) {
        List<Event> history = new ArrayList<>(List.of(new Event("task", task)));
        Map<ToolCall, Integer> seen = new HashMap<>();
        Instant end = clock.instant().plus(maxTime);
        for (int step = 0; step < maxSteps; step++) {
            if (clock.instant().isAfter(end)) return new Outcome("STOPPED", "time limit", List.copyOf(history));
            switch (model.next(List.copyOf(history))) {
                case FinalAnswer answer -> { return new Outcome("ANSWERED", answer.text(), List.copyOf(history)); }
                case ToolCall call -> {
                    if (seen.merge(call, 1, Integer::sum) > MAX_REPEATS)
                        return new Outcome("STOPPED", "the same call was repeated", List.copyOf(history));
                    history.add(new Event("call", call.toString()));
                    history.add(new Event("result", execute(call)));
                }
            }
        }
        return new Outcome("STOPPED", "step limit", List.copyOf(history));
    }

    private String execute(ToolCall call) {
        Tool tool = tools.get(call.tool());
        if (tool == null) return "Error: unknown tool. Available: " + tools.keySet();
        if (tool.risk() == Risk.IRREVERSIBLE && !approval.granted(call)) return "Refused by a person. Do not try again; explain what you wanted to do.";
        try {
            return tool.run(call.argumentsJson());
        } catch (IllegalArgumentException e) {
            return "Error: " + e.getMessage(); // tells the model how to correct the call
        } catch (RuntimeException e) {
            return "Error: the tool failed. Try another way or stop."; // no internals
        }
    }
}
