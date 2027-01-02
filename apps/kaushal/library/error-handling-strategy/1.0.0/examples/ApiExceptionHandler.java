package com.example.errors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    /** A failure the client can act on. The code is a contract; the message is for people. */
    public static class AppException extends RuntimeException {
        private final HttpStatus status;
        private final String code;

        public AppException(HttpStatus status, String code, String safeMessage, Throwable cause) {
            super(safeMessage, cause);
            this.status = status;
            this.code = code;
        }
    }

    @ExceptionHandler(AppException.class)
    ProblemDetail application(AppException e) {
        if (e.status.is5xxServerError()) log.error("Request failed: {}", e.code, e);
        else log.info("Request refused: {}", e.code);
        return problem(e.status, e.code, e.getMessage());
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail unexpected(Exception e) {
        log.error("Unhandled failure", e);
        return problem(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Something went wrong on our side");
    }

    private static ProblemDetail problem(HttpStatus status, String code, String detail) {
        ProblemDetail body = ProblemDetail.forStatusAndDetail(status, detail);
        body.setProperty("code", code);
        return body;
    }
}
