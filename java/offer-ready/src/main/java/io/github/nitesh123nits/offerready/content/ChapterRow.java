package io.github.nitesh123nits.offerready.content;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "content_chapter")
public class ChapterRow {
    @Id private String id;
    @Column(name = "module_id", nullable = false) private String moduleId;
    @Column(nullable = false) private String title;
    @Column(nullable = false) private String blurb;
    @Column(nullable = false) private int position;

    protected ChapterRow() {}

    public ChapterRow(String id, String moduleId, String title, String blurb, int position) {
        this.id = id; this.moduleId = moduleId; this.title = title; this.blurb = blurb; this.position = position;
    }
    public String getId() { return id; }
    public String getModuleId() { return moduleId; }
    public String getTitle() { return title; }
    public String getBlurb() { return blurb; }
    public int getPosition() { return position; }
}
