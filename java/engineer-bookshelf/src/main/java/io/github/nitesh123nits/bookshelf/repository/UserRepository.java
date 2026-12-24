package io.github.nitesh123nits.bookshelf.repository;

import io.github.nitesh123nits.bookshelf.model.UserAccount;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class UserRepository {
    private final JdbcClient jdbc;

    public UserRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public Optional<UserAccount> findByEmail(String email) {
        return jdbc.sql("SELECT id, email, password_hash FROM app_user WHERE email = :email")
                .param("email", email).query(UserAccount.class).optional();
    }

    /** Empty when the email is already registered; the unique constraint decides, so concurrent sign-ups are safe. */
    public Optional<UserAccount> insert(String email, String passwordHash) {
        return jdbc.sql("""
                        INSERT INTO app_user (email, password_hash) VALUES (:email, :hash)
                        ON CONFLICT (email) DO NOTHING
                        RETURNING id, email, password_hash""")
                .param("email", email).param("hash", passwordHash).query(UserAccount.class).optional();
    }
}
