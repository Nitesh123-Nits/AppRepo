package io.github.nitesh123nits.penumbra.service;

import com.fasterxml.jackson.databind.JsonNode;

public interface LibraryService {
    /** Null when the reader has never synced. */
    JsonNode load(long userId);
    void save(long userId, JsonNode library);
}
