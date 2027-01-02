package com.example.idempotency;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.function.Supplier;

/** For effects that live in the same database. Table: unique (caller_id, operation, idem_key). */
@Component
public class IdempotentExecutor {
    public record Stored(String requestHash, String response) {}
    public static final class KeyReusedException extends RuntimeException {
        KeyReusedException() { super("This idempotency key was used with a different request"); }
    }

    private final JdbcClient jdbc;
    private final TransactionTemplate transaction;

    public IdempotentExecutor(JdbcClient jdbc, TransactionTemplate transaction) {
        this.jdbc = jdbc;
        this.transaction = transaction;
    }

    public String once(String callerId, String operation, String key, String canonicalRequest, Supplier<String> effect) {
        String hash = sha256(canonicalRequest);
        return transaction.execute(status -> {
            // A parallel request with this key waits here until the first one commits or rolls back.
            int inserted = jdbc.sql("""
                            INSERT INTO idempotency_key (caller_id, operation, idem_key, request_hash)
                            VALUES (:caller, :operation, :key, :hash) ON CONFLICT DO NOTHING""")
                    .param("caller", callerId).param("operation", operation).param("key", key).param("hash", hash).update();
            if (inserted == 0) return replay(callerId, operation, key, hash);
            String response = effect.get();
            jdbc.sql("""
                            UPDATE idempotency_key SET response = :response
                            WHERE caller_id = :caller AND operation = :operation AND idem_key = :key""")
                    .param("response", response).param("caller", callerId).param("operation", operation).param("key", key).update();
            return response;
        });
    }

    private String replay(String callerId, String operation, String key, String hash) {
        Stored stored = jdbc.sql("""
                        SELECT request_hash, response FROM idempotency_key
                        WHERE caller_id = :caller AND operation = :operation AND idem_key = :key""")
                .param("caller", callerId).param("operation", operation).param("key", key).query(Stored.class).single();
        if (!stored.requestHash().equals(hash)) throw new KeyReusedException();
        return stored.response();
    }

    private static String sha256(String text) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
