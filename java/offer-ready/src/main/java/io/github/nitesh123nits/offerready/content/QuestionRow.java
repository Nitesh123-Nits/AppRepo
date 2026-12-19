package io.github.nitesh123nits.offerready.content;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "content_question")
public class QuestionRow {
    @Id private String id;
    @Column(name = "module_id", nullable = false) private String moduleId;
    @Column(name = "chapter_id", nullable = false) private String chapterId;
    @Column(nullable = false) private String title;
    @Column(nullable = false) private String type;
    @Column(nullable = false) private String level;
    @Column(nullable = false) private int minutes;
    @Column(nullable = false) private String tags;
    @Column(nullable = false) private String lists;
    @Column(nullable = false) private String quick;
    @Column(name = "key_points", nullable = false) private String keyPoints;
    @Column(nullable = false) private int position;

    protected QuestionRow() {}

    public QuestionRow(String id, String moduleId, String chapterId, String title, String type, String level, int minutes,
                       String tags, String lists, String quick, String keyPoints, int position) {
        this.id = id; this.moduleId = moduleId; this.chapterId = chapterId; this.title = title; this.type = type;
        this.level = level; this.minutes = minutes; this.tags = tags; this.lists = lists; this.quick = quick;
        this.keyPoints = keyPoints; this.position = position;
    }
    public String getId() { return id; }
    public String getModuleId() { return moduleId; }
    public String getChapterId() { return chapterId; }
    public String getTitle() { return title; }
    public String getType() { return type; }
    public String getLevel() { return level; }
    public int getMinutes() { return minutes; }
    public String getTags() { return tags; }
    public String getLists() { return lists; }
    public String getQuick() { return quick; }
    public String getKeyPoints() { return keyPoints; }
    public int getPosition() { return position; }
}
