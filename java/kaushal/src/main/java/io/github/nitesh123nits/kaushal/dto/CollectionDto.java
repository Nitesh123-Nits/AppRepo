package io.github.nitesh123nits.kaushal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

public record CollectionDto(@NotNull @Pattern(regexp = "[a-z0-9]+(-[a-z0-9]+)*") @Size(max = 64) String slug, @NotBlank @Size(max = 100) String title,
                            @NotBlank @Size(max = 300) String summary, @NotEmpty @Size(max = 60) List<@NotBlank @Size(max = 64) String> skills, boolean editorsPick) {}
