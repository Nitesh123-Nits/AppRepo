package io.github.nitesh123nits.viveka.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.util.List;

/** What a device has done since its last sync, and the last number it has seen. */
public record SyncRequest(
        @PositiveOrZero long cursor,
        @NotNull @Size(max = 500) List<@Valid @NotNull AttemptDto> attempts,
        @NotNull @Size(max = 100) List<@Valid @NotNull EntryDto> entries,
        JsonNode learning) {}
