package io.github.nitesh123nits.viveka.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

/** One finished exercise. It never changes, so sending it twice is harmless. */
public record AttemptDto(
        @NotNull UUID id,
        @NotBlank @Size(max = 80) String item,
        @NotBlank @Size(max = 20) String kind,
        @NotBlank @Size(max = 40) String skill,
        @NotBlank @Size(max = 40) String sub,
        @Min(1) @Max(4) int level,
        @DecimalMin("0") @DecimalMax("1") double score,
        @Min(1) @Max(3) Integer conf,
        @PositiveOrZero long ms,
        @Size(max = 20) String mode,
        @NotNull Instant at) {}
