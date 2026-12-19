package io.github.nitesh123nits.offerready.content;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "content_module")
public class ModuleRow {
    @Id private String id;
    @Column(nullable = false) private String title;
    @Column(name = "long_title", nullable = false) private String longTitle;
    @Column(nullable = false) private int position;

    protected ModuleRow() {}

    public ModuleRow(String id, String title, String longTitle, int position) {
        this.id = id; this.title = title; this.longTitle = longTitle; this.position = position;
    }
    public String getId() { return id; }
    public String getTitle() { return title; }
    public String getLongTitle() { return longTitle; }
    public int getPosition() { return position; }
}
