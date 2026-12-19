package io.github.nitesh123nits.offerready.content;

import io.github.nitesh123nits.offerready.common.ApiException;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Read side of the content catalogue. The catalogue is small (hundreds of questions) and read-only between deploys,
 * so after seeding it is held in memory as immutable views: lookups and searches never hit the database.
 */
@Service
public class ContentService {

    public record ModuleView(String id, String title, String longTitle, List<ChapterView> chapters, int questionCount) {}
    public record ChapterView(String id, String module, String title, String blurb, int questionCount) {}
    public record QuestionView(String id, String module, String chapter, String title, String type, String level, int minutes,
                               List<String> tags, List<String> lists, String quick, String keyPoints) {}
    public record Page<T>(List<T> items, int page, int size, long total) {}

    private final ContentSeeder seeder;
    private final ModuleRepository modules;
    private final ChapterRepository chapters;
    private final QuestionRepository questions;

    private volatile List<ModuleView> moduleViews = List.of();
    private volatile List<QuestionView> questionViews = List.of();
    private volatile Map<String, QuestionView> byId = Map.of();

    public ContentService(ContentSeeder seeder, ModuleRepository modules,
                          ChapterRepository chapters, QuestionRepository questions) {
        this.seeder = seeder;
        this.modules = modules;
        this.chapters = chapters;
        this.questions = questions;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void load() {
        try {
            seeder.seed();
        } catch (IOException e) {
            throw new UncheckedIOException("Could not load the content seed", e);
        }
        refresh();
    }

    void refresh() {
        List<QuestionView> qs = questions.findAllByOrderByPositionAsc().stream()
                .map(q -> new QuestionView(q.getId(), q.getModuleId(), q.getChapterId(), q.getTitle(), q.getType(), q.getLevel(),
                        q.getMinutes(), split(q.getTags()), split(q.getLists()), q.getQuick(), q.getKeyPoints()))
                .toList();
        Map<String, Long> perChapter = qs.stream().collect(Collectors.groupingBy(QuestionView::chapter, Collectors.counting()));
        List<ChapterView> chs = chapters.findAllByOrderByPositionAsc().stream()
                .map(c -> new ChapterView(c.getId(), c.getModuleId(), c.getTitle(), c.getBlurb(), perChapter.getOrDefault(c.getId(), 0L).intValue()))
                .toList();
        List<ModuleView> mods = modules.findAllByOrderByPositionAsc().stream()
                .map(m -> {
                    List<ChapterView> own = chs.stream().filter(c -> c.module().equals(m.getId())).toList();
                    return new ModuleView(m.getId(), m.getTitle(), m.getLongTitle(), own, own.stream().mapToInt(ChapterView::questionCount).sum());
                })
                .toList();
        this.questionViews = qs;
        this.byId = qs.stream().collect(Collectors.toUnmodifiableMap(QuestionView::id, Function.identity()));
        this.moduleViews = mods;
    }

    public List<ModuleView> modules() {
        return moduleViews;
    }

    public QuestionView question(String id) {
        return find(id).orElseThrow(() -> ApiException.notFound("Question " + id));
    }

    public Optional<QuestionView> find(String id) {
        return Optional.ofNullable(byId.get(id));
    }

    public boolean exists(String id) {
        return byId.containsKey(id);
    }

    public Page<QuestionView> list(String module, String chapter, String level, String type, String list, int page, int size) {
        int safeSize = Math.max(1, Math.min(size, 100));
        int safePage = Math.max(0, page);
        List<QuestionView> filtered = questionViews.stream()
                .filter(q -> module == null || q.module().equals(module))
                .filter(q -> chapter == null || q.chapter().equals(chapter))
                .filter(q -> level == null || q.level().equalsIgnoreCase(level))
                .filter(q -> type == null || q.type().equals(type))
                .filter(q -> list == null || q.lists().contains(list))
                .toList();
        int from = Math.min(filtered.size(), safePage * safeSize);
        int to = Math.min(filtered.size(), from + safeSize);
        return new Page<>(filtered.subList(from, to), safePage, safeSize, filtered.size());
    }

    /** Ranked search over titles, tags and quick answers; every term must match somewhere. */
    public List<QuestionView> search(String query, int limit) {
        String[] terms = Arrays.stream(query.toLowerCase(Locale.ROOT).split("[^a-z0-9+#]+"))
                .filter(t -> t.length() > 1).toArray(String[]::new);
        if (terms.length == 0) return List.of();
        record Hit(QuestionView q, int score) {}
        return questionViews.stream()
                .map(q -> new Hit(q, score(q, terms)))
                .filter(h -> h.score() > 0)
                .sorted(Comparator.comparingInt(Hit::score).reversed())
                .limit(Math.max(1, Math.min(limit, 50)))
                .map(Hit::q)
                .toList();
    }

    private static int score(QuestionView q, String[] terms) {
        String title = q.title().toLowerCase(Locale.ROOT);
        String tags = (String.join(" ", q.tags()) + " " + q.id().replace('-', ' ') + " " + q.module()).toLowerCase(Locale.ROOT);
        String quick = q.quick().toLowerCase(Locale.ROOT);
        int total = 0;
        for (String t : terms) {
            int s = 0;
            if (title.contains(t)) s += 10;
            if (tags.contains(t)) s += 5;
            if (quick.contains(t)) s += 2;
            if (s == 0) return 0;
            total += s;
        }
        return total;
    }

    private static List<String> split(String csv) {
        return csv == null || csv.isBlank() ? List.of() : List.of(csv.split(","));
    }
}
