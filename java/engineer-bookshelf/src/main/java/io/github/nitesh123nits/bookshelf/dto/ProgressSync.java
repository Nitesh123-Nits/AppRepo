package io.github.nitesh123nits.bookshelf.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** Request: what the device knows. Response: the merged state of all devices. */
public record ProgressSync(@NotNull @Size(max = 1000) List<@NotNull @Valid ProgressItem> items) {}
