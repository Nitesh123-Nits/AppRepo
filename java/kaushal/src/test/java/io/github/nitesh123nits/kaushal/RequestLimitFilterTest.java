package io.github.nitesh123nits.kaushal;

import io.github.nitesh123nits.kaushal.config.AppProperties;
import io.github.nitesh123nits.kaushal.config.RequestLimitFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RequestLimitFilterTest {
    private static final class MovingClock extends Clock {
        private Instant now = Instant.parse("2027-01-01T00:00:00Z");
        @Override public ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(ZoneId zone) { return this; }
        @Override public Instant instant() { return now; }
    }

    private final MovingClock clock = new MovingClock();
    private final RequestLimitFilter filter = new RequestLimitFilter(new AppProperties(new AppProperties.Jwt("x".repeat(32), Duration.ofDays(1)), new AppProperties.Cors(List.of("*")),
            new AppProperties.Admin(null, null), new AppProperties.Limits(2, 3, 100, false)), clock);

    private MockHttpServletResponse login(String address, String forwarded) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/auth/login");
        request.setRemoteAddr(address);
        if (forwarded != null) request.addHeader("X-Forwarded-For", forwarded);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        return response;
    }

    @Test
    void refusesWithRetryAfterAndRecovers() throws Exception {
        assertThat(login("1.1.1.1", null).getStatus()).isEqualTo(200);
        assertThat(login("1.1.1.1", "9.9.9.9").getStatus()).isEqualTo(200);
        MockHttpServletResponse refused = login("1.1.1.1", "8.8.8.8"); // a forged header does not help
        assertThat(refused.getStatus()).isEqualTo(429);
        assertThat(refused.getHeader("Retry-After")).isEqualTo("30");
        assertThat(login("2.2.2.2", null).getStatus()).isEqualTo(200);
        clock.now = clock.now.plusSeconds(30);
        assertThat(login("1.1.1.1", null).getStatus()).isEqualTo(200);
    }

    @Test
    void refusesHugeBodies() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/me/submissions");
        request.setContent(new byte[3_000_001]);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, new MockFilterChain());
        assertThat(response.getStatus()).isEqualTo(413);
    }
}
