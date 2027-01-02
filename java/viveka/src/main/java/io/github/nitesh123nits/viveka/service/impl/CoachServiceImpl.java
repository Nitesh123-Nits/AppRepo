package io.github.nitesh123nits.viveka.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.nitesh123nits.viveka.ai.AiClient;
import io.github.nitesh123nits.viveka.ai.AiClient.Turn;
import io.github.nitesh123nits.viveka.ai.CoachPrompts;
import io.github.nitesh123nits.viveka.config.AppProperties;
import io.github.nitesh123nits.viveka.dto.CoachChatRequest;
import io.github.nitesh123nits.viveka.dto.CoachChatRequest.Author;
import io.github.nitesh123nits.viveka.dto.CoachChatRequest.Mode;
import io.github.nitesh123nits.viveka.dto.CoachChatRequest.Side;
import io.github.nitesh123nits.viveka.dto.CoachReply;
import io.github.nitesh123nits.viveka.dto.CoachStatus;
import io.github.nitesh123nits.viveka.dto.ReviewRequest;
import io.github.nitesh123nits.viveka.dto.ReviewResponse;
import io.github.nitesh123nits.viveka.exception.ApiException;
import io.github.nitesh123nits.viveka.repository.CoachUsageRepository;
import io.github.nitesh123nits.viveka.service.CoachService;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.stream.StreamSupport;

@Service
public class CoachServiceImpl implements CoachService {
    /** Generous, because the model's thinking counts as output. The prompts keep the visible replies short. */
    private static final int CHAT_TOKENS = 4_000;
    private static final int REVIEW_TOKENS = 6_000;
    private final AiClient ai;
    private final CoachUsageRepository usage;
    private final AppProperties properties;
    private final ObjectMapper json;
    private final Clock clock;

    public CoachServiceImpl(AiClient ai, CoachUsageRepository usage, AppProperties properties, ObjectMapper json, Clock clock) {
        this.ai = ai;
        this.usage = usage;
        this.properties = properties;
        this.json = json;
        this.clock = clock;
    }

    @Override
    public CoachStatus status() { return new CoachStatus(properties.ai().enabled()); }

    @Override
    public CoachReply chat(long userId, CoachChatRequest request) {
        boolean debate = request.mode() == Mode.DEBATE;
        if (debate && (request.topic() == null || request.topic().isBlank() || request.side() == null))
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_DEBATE", "A debate needs a topic and a side");
        List<Turn> turns = request.messages().stream().dropWhile(m -> m.role() == Author.COACH)
                .map(m -> new Turn(m.role() == Author.USER ? AiClient.Role.USER : AiClient.Role.ASSISTANT, m.text())).toList();
        if (turns.isEmpty() || turns.getLast().role() != AiClient.Role.USER)
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_CONVERSATION", "The last message must come from the person");
        admit(userId);
        String system = debate ? CoachPrompts.debate(request.topic(), request.side() == Side.FOR ? "against" : "for") : CoachPrompts.COACH;
        return new CoachReply(ai.complete(system, turns, CHAT_TOKENS));
    }

    @Override
    public ReviewResponse review(long userId, ReviewRequest request) {
        admit(userId);
        String prompt = "<task>%s</task>\n<considerations>%s</considerations>\n<answer>%s</answer>".formatted(request.task(), String.join("\n", request.points()), request.answer());
        return parse(ai.complete(CoachPrompts.REVIEW, List.of(new Turn(AiClient.Role.USER, prompt)), REVIEW_TOKENS));
    }

    /** Checks that the coach is on and that the person has requests left. Invalid requests are refused earlier and cost nothing. */
    private void admit(long userId) {
        if (!properties.ai().enabled()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_DISABLED", "The AI coach is not enabled on this server");
        if (!usage.take(userId, clock.instant().truncatedTo(ChronoUnit.HOURS), properties.ai().requestsPerHour()))
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_LIMIT", "You have used the AI coach a lot this hour. Try again later");
    }

    private ReviewResponse parse(String text) {
        int start = text.indexOf('{'), end = text.lastIndexOf('}');
        if (start >= 0 && end > start) {
            try {
                JsonNode n = json.readTree(text.substring(start, end + 1));
                if (!n.path("summary").asText().isBlank())
                    return new ReviewResponse(n.path("summary").asText(), firstThree(n.path("strengths")), firstThree(n.path("gaps")), n.path("question").asText());
            } catch (JsonProcessingException ignored) {
                // Not JSON after all: reported below like any other unusable reply.
            }
        }
        throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "The AI coach gave no usable review. Try again");
    }

    private static List<String> firstThree(JsonNode list) {
        return StreamSupport.stream(list.spliterator(), false).filter(JsonNode::isTextual).map(JsonNode::asText).limit(3).toList();
    }

    @Scheduled(cron = "0 17 3 * * *")
    void forgetOldUsage() { usage.deleteBefore(clock.instant().minus(Duration.ofDays(2))); }
}
