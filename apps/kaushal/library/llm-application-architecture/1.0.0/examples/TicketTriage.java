package com.example.llm;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.Set;

public final class TicketTriage {
    /** The one seam to any provider. Timeouts, retries, budgets and logging live behind it. */
    public interface ModelGateway { String completeJson(String promptId, String input); }

    public record Triage(String queue, int priority, String reason) {}

    private static final Set<String> QUEUES = Set.of("billing", "technical", "account");
    private static final Triage NEEDS_A_PERSON = new Triage("manual-review", 2, "Automatic triage was not possible");

    private final ModelGateway model;
    private final ObjectMapper json = new ObjectMapper().enable(DeserializationFeature.FAIL_ON_NULL_FOR_PRIMITIVES);

    public TicketTriage(ModelGateway model) { this.model = model; }

    public Triage triage(String ticketText) {
        String input = ticketText;
        for (int attempt = 0; attempt < 2; attempt++) {
            try {
                return validated(model.completeJson("triage-v3", input));
            } catch (IllegalArgumentException invalid) {
                input = ticketText + "\n\nYour last answer was rejected: " + invalid.getMessage();
            }
        }
        return NEEDS_A_PERSON;
    }

    private Triage validated(String answer) {
        Triage triage;
        try {
            triage = json.readValue(answer, Triage.class);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("not valid JSON for the schema");
        }
        if (triage == null || triage.queue() == null || !QUEUES.contains(triage.queue())) throw new IllegalArgumentException("queue must be one of " + QUEUES);
        if (triage.priority() < 1 || triage.priority() > 4) throw new IllegalArgumentException("priority must be 1 to 4");
        return triage;
    }
}
