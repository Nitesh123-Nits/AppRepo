package io.github.nitesh123nits.viveka.dto;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.List;

/** Everything after the cursor. When {@code more} is true, the device asks again with the new cursor. */
public record SyncResponse(long cursor, boolean more, List<AttemptDto> attempts, List<EntryDto> entries, JsonNode learning) {}
