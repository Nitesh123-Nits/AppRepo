package io.github.nitesh123nits.penumbra.repository;

import io.github.nitesh123nits.penumbra.model.Role;
import io.github.nitesh123nits.penumbra.model.UserAccount;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public class UserRepository {
    private final JdbcClient jdbc;

    public UserRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public Optional<UserAccount> findByEmail(String email) {
        return jdbc.sql("SELECT id, email, password_hash, role FROM app_user WHERE email = :email")
                .param("email", email).query(UserAccount.class).optional();
    }

    /** Empty when the email is already registered; the unique constraint decides, so concurrent sign-ups are safe. */
    public Optional<UserAccount> insert(String email, String passwordHash, Role role) {
        return jdbc.sql("""
                        INSERT INTO app_user (email, password_hash, role) VALUES (:email, :hash, :role)
                        ON CONFLICT (email) DO NOTHING
                        RETURNING id, email, password_hash, role""")
                .param("email", email).param("hash", passwordHash).param("role", role.name()).query(UserAccount.class).optional();
    }
}
