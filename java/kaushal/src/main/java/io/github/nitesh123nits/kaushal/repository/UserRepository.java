package io.github.nitesh123nits.kaushal.repository;

import io.github.nitesh123nits.kaushal.dto.ProfileDto.UserRow;
import io.github.nitesh123nits.kaushal.model.Role;
import io.github.nitesh123nits.kaushal.model.UserAccount;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class UserRepository {
    private static final String COLUMNS = "id, username, email, password_hash, display_name, bio, website, role, created_at";
    private final JdbcClient jdbc;

    public UserRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public Optional<UserAccount> findById(long id) { return jdbc.sql("SELECT " + COLUMNS + " FROM app_user WHERE id = :id").param("id", id).query(UserAccount.class).optional(); }
    public Optional<UserAccount> findByEmail(String email) { return jdbc.sql("SELECT " + COLUMNS + " FROM app_user WHERE email = :email").param("email", email).query(UserAccount.class).optional(); }
    public Optional<UserAccount> findByUsername(String username) { return jdbc.sql("SELECT " + COLUMNS + " FROM app_user WHERE username = :name").param("name", username).query(UserAccount.class).optional(); }

    /** Empty when the email or the username is taken. The unique constraints decide, so concurrent sign-ups are safe. */
    public Optional<UserAccount> insert(String username, String email, String passwordHash, String displayName, Role role) {
        return jdbc.sql("INSERT INTO app_user (username, email, password_hash, display_name, role) VALUES (:username, :email, :hash, :name, :role) ON CONFLICT DO NOTHING RETURNING " + COLUMNS)
                .param("username", username).param("email", email).param("hash", passwordHash).param("name", displayName).param("role", role.name())
                .query(UserAccount.class).optional();
    }

    public void updateProfile(long id, String displayName, String bio, String website) {
        jdbc.sql("UPDATE app_user SET display_name = :name, bio = :bio, website = :website WHERE id = :id")
                .param("name", displayName).param("bio", bio).param("website", website).param("id", id).update();
    }

    public void updatePassword(long id, String hash) { jdbc.sql("UPDATE app_user SET password_hash = :hash WHERE id = :id").param("hash", hash).param("id", id).update(); }
    public void updateRole(long id, Role role) { jdbc.sql("UPDATE app_user SET role = :role WHERE id = :id").param("role", role.name()).param("id", id).update(); }

    /** Reviews and submissions go with the account. Published skills stay, without an owner, because projects depend on them. */
    public void delete(long id) { jdbc.sql("DELETE FROM app_user WHERE id = :id").param("id", id).update(); }

    public List<UserRow> search(String text, int limit) {
        return jdbc.sql("""
                        SELECT u.username, u.email, u.display_name, u.role, to_char(u.created_at, 'YYYY-MM-DD') AS since,
                               (SELECT count(*) FROM skill s WHERE s.owner_id = u.id) AS skills
                        FROM app_user u WHERE :text = '' OR u.username LIKE :like OR u.email LIKE :like
                        ORDER BY u.created_at DESC, u.id DESC LIMIT :limit""")
                .param("text", text).param("like", "%" + text.replaceAll("([\\\\%_])", "\\\\$1") + "%").param("limit", limit).query(UserRow.class).list();
    }
}
