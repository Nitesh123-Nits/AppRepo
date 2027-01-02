package io.github.nitesh123nits.viveka.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

/** Something the person wrote. The version with the latest {@code updated} wins. */
public record EntryDto(
        @NotNull UUID id,
        @NotBlank @Size(max = 20) String type,
        @Size(max = 80) String item,
        @NotNull @Size(max = 300) String title,
        @NotNull @Size(max = 20_000) String text,
        JsonNode data,
        @NotNull Instant at,
        @NotNull Instant updated,
        boolean deleted) {}
