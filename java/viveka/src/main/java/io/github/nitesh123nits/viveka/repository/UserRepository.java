package io.github.nitesh123nits.viveka.repository;

import io.github.nitesh123nits.viveka.model.Role;
import io.github.nitesh123nits.viveka.model.UserAccount;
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

    public Optional<UserAccount> findById(long id) {
        return jdbc.sql("SELECT id, email, password_hash, role FROM app_user WHERE id = :id").param("id", id).query(UserAccount.class).optional();
    }

    /** Everything that belongs to the person goes with the account (ON DELETE CASCADE). */
    public void delete(long id) { jdbc.sql("DELETE FROM app_user WHERE id = :id").param("id", id).update(); }

    /** Empty when the email is already registered; the unique constraint decides, so concurrent sign-ups are safe. */
    public Optional<UserAccount> insert(String email, String passwordHash, Role role) {
        return jdbc.sql("""
                        INSERT INTO app_user (email, password_hash, role) VALUES (:email, :hash, :role)
                        ON CONFLICT (email) DO NOTHING
                        RETURNING id, email, password_hash, role""")
                .param("email", email).param("hash", passwordHash).param("role", role.name()).query(UserAccount.class).optional();
    }
}
