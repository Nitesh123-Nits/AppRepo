package io.github.nitesh123nits.viveka.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ReviewRequest(
        @NotBlank @Size(max = 6_000) String task,
        @NotBlank @Size(max = 20_000) String answer,
        @NotNull @Size(max = 10) List<@NotBlank @Size(max = 300) String> points) {}
