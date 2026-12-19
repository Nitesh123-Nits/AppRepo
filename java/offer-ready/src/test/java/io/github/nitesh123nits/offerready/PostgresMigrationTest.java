package io.github.nitesh123nits.offerready;

import io.github.nitesh123nits.offerready.content.ContentService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Runs the Flyway migrations and the content seed against a real PostgreSQL (the production engine).
 * Skipped automatically where Docker isn't available; CI runs it.
 */
@SpringBootTest
@ActiveProfiles("test")
@Testcontainers(disabledWithoutDocker = true)
class PostgresMigrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired ContentService content;

    @Test
    void migrationsAndSeedWorkOnPostgres() {
        assertThat(content.modules()).isNotEmpty();
        assertThat(content.exists("hashmap-internals")).isTrue();
    }
}
