package io.github.nitesh123nits.viveka.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

/** The conversation so far; the server keeps none of it. Topic and side are used in debates only. */
public record CoachChatRequest(
        @NotNull Mode mode,
        @Size(max = 200) String topic,
        Side side,
        @NotEmpty @Size(max = 24) List<@Valid @NotNull Message> messages) {

    public enum Mode { COACH, DEBATE }
    public enum Side { FOR, AGAINST }
    public enum Author { USER, COACH }
    public record Message(@NotNull Author role, @NotBlank @Size(max = 6_000) String text) {}
}
