package io.github.nitesh123nits.offerready.content;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Public, read-only content API shared by all clients. */
@RestController
public class ContentController {

    private final ContentService content;

    public ContentController(ContentService content) {
        this.content = content;
    }

    @GetMapping("/api/content/modules")
    public List<ContentService.ModuleView> modules() {
        return content.modules();
    }

    @GetMapping("/api/content/questions")
    public ContentService.Page<ContentService.QuestionView> questions(
            @RequestParam(required = false) String module,
            @RequestParam(required = false) String chapter,
            @RequestParam(required = false) String level,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String list,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return content.list(module, chapter, level, type, list, page, size);
    }

    @GetMapping("/api/content/questions/{id}")
    public ContentService.QuestionView question(@PathVariable String id) {
        return content.question(id);
    }

    @GetMapping("/api/search")
    public List<ContentService.QuestionView> search(@RequestParam String q, @RequestParam(defaultValue = "20") int limit) {
        return content.search(q, limit);
    }
}
