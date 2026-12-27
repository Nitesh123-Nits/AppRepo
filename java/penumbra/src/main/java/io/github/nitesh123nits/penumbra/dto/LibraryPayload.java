package io.github.nitesh123nits.penumbra.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotNull;

/** The reader's whole library as the web app stores it. The server keeps it opaque, so the app can evolve freely. */
public record LibraryPayload(@NotNull JsonNode library) {}
