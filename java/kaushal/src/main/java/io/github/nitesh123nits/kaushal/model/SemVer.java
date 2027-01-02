package io.github.nitesh123nits.kaushal.model;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** major.minor.patch. Numbers are compared as numbers, so 1.10.0 is newer than 1.9.0. */
public record SemVer(int major, int minor, int patch) implements Comparable<SemVer> {
    public static final String PATTERN = "(0|[1-9]\\d{0,4})\\.(0|[1-9]\\d{0,4})\\.(0|[1-9]\\d{0,4})";
    private static final Pattern FORMAT = Pattern.compile(PATTERN);

    public static SemVer parse(String text) {
        Matcher m = FORMAT.matcher(text);
        if (!m.matches()) throw new IllegalArgumentException("Not a version: " + text);
        return new SemVer(Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3)));
    }

    public Integer[] sortKey() { return new Integer[] {major, minor, patch}; }

    @Override
    public int compareTo(SemVer o) {
        int byMajor = Integer.compare(major, o.major);
        int byMinor = Integer.compare(minor, o.minor);
        return byMajor != 0 ? byMajor : byMinor != 0 ? byMinor : Integer.compare(patch, o.patch);
    }
}
