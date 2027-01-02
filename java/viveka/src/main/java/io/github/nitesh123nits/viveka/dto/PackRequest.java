package io.github.nitesh123nits.viveka.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PackRequest(@NotBlank @Size(max = 200) String title, @NotNull JsonNode content, boolean published) {}
