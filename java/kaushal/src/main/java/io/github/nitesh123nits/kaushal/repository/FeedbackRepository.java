package io.github.nitesh123nits.kaushal.repository;

import io.github.nitesh123nits.kaushal.dto.AdminDto;
import io.github.nitesh123nits.kaushal.dto.FeedbackDto.Report;
import io.github.nitesh123nits.kaushal.dto.FeedbackDto.Review;
import io.github.nitesh123nits.kaushal.dto.SkillStats;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Reviews, reports, downloads, and the numbers made from them. */
@Repository
public class FeedbackRepository {
    private final JdbcClient jdbc;

    public FeedbackRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public void saveReview(long skillId, long userId, int rating, String body, String version) {
        jdbc.sql("""
                        INSERT INTO review (skill_id, user_id, rating, body, version) VALUES (:skill, :user, :rating, :body, :version)
                        ON CONFLICT (skill_id, user_id) DO UPDATE SET rating = excluded.rating, body = excluded.body, version = excluded.version, updated_at = now()""")
                .param("skill", skillId).param("user", userId).param("rating", rating).param("body", body).param("version", version).update();
    }

    public boolean deleteReview(long skillId, String username) {
        return jdbc.sql("DELETE FROM review WHERE skill_id = :skill AND user_id = (SELECT id FROM app_user WHERE username = :name)").param("skill", skillId).param("name", username).update() == 1;
    }

    public List<Review> reviews(long skillId) {
        return jdbc.sql("""
                        SELECT u.username, u.display_name, r.rating, r.body, r.version, to_char(r.updated_at, 'YYYY-MM-DD') AS updated_at
                        FROM review r JOIN app_user u ON u.id = r.user_id WHERE r.skill_id = :skill ORDER BY r.updated_at DESC LIMIT 100""")
                .param("skill", skillId).query(Review.class).list();
    }

    public void addReport(long skillId, long reporterId, String reason, String details) {
        jdbc.sql("INSERT INTO report (skill_id, reporter_id, reason, details) VALUES (:skill, :reporter, :reason, :details)")
                .param("skill", skillId).param("reporter", reporterId).param("reason", reason).param("details", details).update();
    }

    public List<Report> reports(String status) {
        return jdbc.sql("""
                        SELECT r.id, s.slug, s.title, coalesce(u.username, 'former member') AS reporter, r.reason, r.details, r.status, r.resolution, to_char(r.created_at, 'YYYY-MM-DD') AS created_at
                        FROM report r JOIN skill s ON s.id = r.skill_id LEFT JOIN app_user u ON u.id = r.reporter_id WHERE r.status = :status ORDER BY r.created_at LIMIT 200""")
                .param("status", status).query(Report.class).list();
    }

    /** Returns the id of the reported skill. Empty when the report does not exist or was closed already. */
    public Optional<Long> resolveReport(long id, String status, String resolution, long userId) {
        return jdbc.sql("UPDATE report SET status = :status, resolution = :resolution, resolved_by = :user, resolved_at = now() WHERE id = :id AND status = 'OPEN' RETURNING skill_id")
                .param("status", status).param("resolution", resolution).param("user", userId).param("id", id).query(Long.class).optional();
    }

    /** A second download by the same visitor on the same day is not counted. */
    public void addDownload(String slug, String version, LocalDate day, String visitor) {
        jdbc.sql("""
                        INSERT INTO download (skill_id, version, day, visitor)
                        SELECT s.id, v.version, :day, :visitor FROM skill s JOIN skill_version v ON v.skill_id = s.id
                        WHERE s.slug = :slug AND v.version = :version AND s.status = 'PUBLISHED' ON CONFLICT DO NOTHING""")
                .param("slug", slug).param("version", version).param("day", day).param("visitor", visitor).update();
    }

    public Map<String, SkillStats> stats() {
        Map<String, SkillStats> result = new LinkedHashMap<>();
        jdbc.sql("""
                        SELECT s.slug, coalesce(d.total, 0) AS downloads, coalesce(d.week, 0) AS week, r.average, coalesce(r.ratings, 0) AS ratings
                        FROM skill s
                        LEFT JOIN (SELECT skill_id, count(*) AS total, count(*) FILTER (WHERE day > current_date - 7) AS week FROM download GROUP BY skill_id) d ON d.skill_id = s.id
                        LEFT JOIN (SELECT skill_id, round(avg(rating), 1) AS average, count(*) AS ratings FROM review GROUP BY skill_id) r ON r.skill_id = s.id
                        WHERE s.status = 'PUBLISHED'""")
                .query(rs -> {
                    double average = rs.getDouble("average");
                    result.put(rs.getString("slug"), new SkillStats(rs.getLong("downloads"), rs.getLong("week"), rs.wasNull() ? null : average, rs.getLong("ratings")));
                });
        return result;
    }

    public AdminDto.Analytics analytics() {
        List<AdminDto.Day> days = jdbc.sql("""
                        SELECT to_char(x.day, 'YYYY-MM-DD') AS day, count(d.skill_id) AS downloads
                        FROM generate_series(current_date - 29, current_date, interval '1 day') AS x(day) LEFT JOIN download d ON d.day = x.day::date GROUP BY x.day ORDER BY x.day""").query(AdminDto.Day.class).list();
        List<AdminDto.Top> top = jdbc.sql("""
                        SELECT s.slug, s.title, count(*) AS downloads, count(*) FILTER (WHERE d.day > current_date - 7) AS week
                        FROM download d JOIN skill s ON s.id = d.skill_id GROUP BY s.id ORDER BY downloads DESC, s.slug LIMIT 10""").query(AdminDto.Top.class).list();
        return new AdminDto.Analytics(count("skill WHERE status = 'PUBLISHED'"), count("app_user"), count("submission WHERE status = 'PENDING'"), count("report WHERE status = 'OPEN'"), count("download"), days, top);
    }

    private long count(String constantFrom) { return jdbc.sql("SELECT count(*) FROM " + constantFrom).query(Long.class).single(); }
}
