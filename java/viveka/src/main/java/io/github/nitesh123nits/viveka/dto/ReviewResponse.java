package io.github.nitesh123nits.viveka.dto;

import java.util.List;

public record ReviewResponse(String summary, List<String> strengths, List<String> gaps, String question) {}
