package io.github.nitesh123nits.offerready.content;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;

@Entity
@Table(name = "content_state")
public class StateRow {
    @Id private Integer id;
    @Column(nullable = false) private String checksum;
    @Column(name = "loaded_at", nullable = false) private OffsetDateTime loadedAt;

    protected StateRow() {}

    public StateRow(String checksum) { this.id = 1; this.checksum = checksum; this.loadedAt = OffsetDateTime.now(); }
    public String getChecksum() { return checksum; }
}
