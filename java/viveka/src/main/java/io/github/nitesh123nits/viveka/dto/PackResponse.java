package io.github.nitesh123nits.viveka.dto;

import com.fasterxml.jackson.databind.JsonNode;

public record PackResponse(String id, String title, int version, JsonNode content) {}
