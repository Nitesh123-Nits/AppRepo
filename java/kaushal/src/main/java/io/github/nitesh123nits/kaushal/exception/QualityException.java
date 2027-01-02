package io.github.nitesh123nits.kaushal.exception;

import org.springframework.http.HttpStatus;

import java.util.List;

/** The package does not meet the skill standard. Carries every finding, so the author can fix all at once. */
public class QualityException extends ApiException {
    private final List<String> findings;

    public QualityException(List<String> findings) {
        super(HttpStatus.UNPROCESSABLE_ENTITY, "QUALITY", "The skill does not meet the standard yet");
        this.findings = List.copyOf(findings);
    }

    public List<String> findings() { return findings; }
}
