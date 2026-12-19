package io.github.nitesh123nits.offerready.ai;

/** Port to a language model. One implementation talks to the Anthropic Messages API; tests use a fake. */
public interface AiClient {

    /** Sends one system + user prompt and returns the model's text reply. */
    String complete(String system, String user);
}
