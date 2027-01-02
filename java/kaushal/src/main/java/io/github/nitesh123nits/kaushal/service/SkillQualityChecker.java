package io.github.nitesh123nits.kaushal.service;

import io.github.nitesh123nits.kaushal.dto.SkillDraft.PackageFile;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The skill standard, enforced on the server. These are the errors of lib/standard.ts in the web app; that file also gives warnings.
 * A test runs the whole official library through this class.
 */
@Component
public class SkillQualityChecker {
    private static final Map<String, Integer> SECTIONS = new LinkedHashMap<>();
    static {
        SECTIONS.put("Purpose", 0);
        SECTIONS.put("Scope", 0);
        SECTIONS.put("When to use", 1);
        SECTIONS.put("When not to use", 1);
        SECTIONS.put("Prerequisites", 1);
        SECTIONS.put("Core principles", 2);
        SECTIONS.put("Mandatory engineering rules", 6);
        SECTIONS.put("Recommended implementation patterns", 2);
        SECTIONS.put("Project structure", 0);
        SECTIONS.put("Naming conventions", 1);
        SECTIONS.put("Security requirements", 1);
        SECTIONS.put("Performance considerations", 1);
        SECTIONS.put("Testing requirements", 2);
        SECTIONS.put("Anti-patterns", 3);
        SECTIONS.put("Code examples", 1);
        SECTIONS.put("Implementation checklist", 4);
        SECTIONS.put("Definition of Done", 1);
        SECTIONS.put("References", 1);
    }
    private static final int MAX_TOTAL_BYTES = 1_000_000;
    private static final Pattern PATH = Pattern.compile("[A-Za-z0-9_-][A-Za-z0-9._-]*(/[A-Za-z0-9_-][A-Za-z0-9._-]*){0,9}");
    private static final Pattern FRONTMATTER = Pattern.compile("\\A---\\r?\\n(.*?)\\r?\\n---\\r?\\n", Pattern.DOTALL);
    private static final Pattern FIELD = Pattern.compile("^([a-z-]+):\\s*(.*?)\\s*$", Pattern.MULTILINE);
    private static final Pattern ITEM = Pattern.compile("^(?:-|\\d+\\.)\\s+\\S.*$", Pattern.MULTILINE);
    private static final Pattern LINK = Pattern.compile("]\\(((?:examples|references|templates|scripts|assets)/[^)#\\s]+)");
    private static final List<Pattern> VAGUE = List.of(vague("\\bwrite clean code\\b"), vague("\\bfollow (the )?best practices\\b"), vague("\\buse (proper|appropriate) (error handling|naming|security|logging)\\b"),
            vague("\\bmake (it|sure it is) (scalable|secure|robust)\\b"), vague("\\bas needed\\.$"), vague("\\bhandle errors (properly|correctly|gracefully)\\b"));
    private static final List<Pattern> SECRETS = List.of(Pattern.compile("-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----"), Pattern.compile("\\bAKIA[0-9A-Z]{16}\\b"),
            Pattern.compile("\\bgh[pousr]_[A-Za-z0-9]{36}\\b"), Pattern.compile("\\bsk-[A-Za-z0-9_-]{32,}\\b"));

    private static Pattern vague(String regex) { return Pattern.compile(regex, Pattern.CASE_INSENSITIVE); }

    /** Returns every problem, or an empty list. */
    public List<String> check(String slug, List<PackageFile> files, String format) {
        List<String> findings = new ArrayList<>();
        Set<String> paths = new HashSet<>();
        long total = 0;
        for (PackageFile f : files) {
            total += f.content().getBytes(StandardCharsets.UTF_8).length;
            if (!PATH.matcher(f.path()).matches()) findings.add("File path not allowed: " + f.path());
            if (!paths.add(f.path().toLowerCase(Locale.ROOT))) findings.add("Two files share the path " + f.path());
            if (f.content().indexOf('\0') >= 0) findings.add(f.path() + " is not a text file");
            if (SECRETS.stream().anyMatch(s -> s.matcher(f.content()).find())) findings.add(f.path() + " seems to contain a secret key");
        }
        if (total > MAX_TOTAL_BYTES) findings.add("The package is larger than 1 MB");
        PackageFile skill = files.stream().filter(f -> f.path().equals("SKILL.md")).findFirst().orElse(null);
        if (skill == null) {
            findings.add("SKILL.md is missing");
            return findings;
        }
        Map<String, String> fields = fields(skill.content());
        if (!slug.equals(fields.get("name"))) findings.add("\"name\" in SKILL.md must be " + slug);
        String description = fields.getOrDefault("description", "");
        if (description.isEmpty() || description.equals("\"\"")) findings.add("SKILL.md needs a \"description\"");
        if (description(skill.content()).length() > 1024) findings.add("The description may have at most 1,024 characters");
        Matcher links = LINK.matcher(skill.content());
        while (links.find()) {
            String target = links.group(1);
            if (files.stream().noneMatch(f -> f.path().equals(target))) findings.add("SKILL.md links to " + target + ", which is not in the package");
        }
        if (format.equals("standard")) checkSections(sections(skill.content()), findings);
        return findings;
    }

    private static void checkSections(Map<String, String> found, List<String> findings) {
        SECTIONS.forEach((title, minimum) -> {
            String text = found.getOrDefault(title, "");
            if (text.isBlank()) findings.add("Section missing or empty: " + title);
            else if (ITEM.matcher(text).results().count() < minimum) findings.add(title + " needs at least " + minimum + " items");
            if (!title.equals("Anti-patterns"))
                ITEM.matcher(text).results().map(r -> r.group().strip()).filter(item -> VAGUE.stream().anyMatch(v -> v.matcher(item).find()))
                        .forEach(item -> findings.add("Too vague to act on: " + item.substring(0, Math.min(90, item.length()))));
        });
        if (!found.getOrDefault("References", "").contains("](https://")) findings.add("References need at least one https link");
    }

    private static Map<String, String> fields(String skill) {
        Map<String, String> fields = new LinkedHashMap<>();
        Matcher front = FRONTMATTER.matcher(skill);
        if (front.find()) FIELD.matcher(front.group(1)).results().forEach(m -> fields.put(m.group(1), m.group(2)));
        return fields;
    }

    /** The text an agent reads to decide whether the skill applies. */
    public static String description(String skill) {
        String value = fields(skill).getOrDefault("description", "");
        boolean quoted = value.length() >= 2 && value.startsWith("\"") && value.endsWith("\"");
        return quoted ? value.substring(1, value.length() - 1).replace("\\\"", "\"").replace("\\\\", "\\") : value;
    }

    /** Splits at "## " headings, ignoring those inside code fences. */
    private static Map<String, String> sections(String body) {
        Map<String, String> result = new LinkedHashMap<>();
        StringBuilder text = new StringBuilder();
        String title = null;
        boolean fenced = false;
        for (String line : body.lines().toList()) {
            String trimmed = line.stripLeading();
            if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) fenced = !fenced;
            if (!fenced && line.startsWith("## ")) {
                if (title != null) result.put(title, text.toString());
                title = line.substring(3).strip();
                text.setLength(0);
            } else text.append(line).append('\n');
        }
        if (title != null) result.put(title, text.toString());
        return result;
    }
}
