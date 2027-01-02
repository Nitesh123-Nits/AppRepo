package io.github.nitesh123nits.viveka.ai;

import java.util.List;

/** Port to a language model. One implementation talks to the Anthropic Messages API; the tests use a fake. */
public interface AiClient {
    enum Role { USER, ASSISTANT }
    record Turn(Role role, String text) {}

    /** @param maxTokens limit for the whole output, including the model's thinking */
    String complete(String system, List<Turn> turns, int maxTokens);
}
