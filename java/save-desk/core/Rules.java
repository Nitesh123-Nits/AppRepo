package io.github.nitesh123nits.savedesk;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Rules shared by the Android app and the web server: which links are accepted, which yt-dlp
 * arguments each quality maps to, and which hosts images may be fetched from. Plain Java only.
 */
public final class Rules {
    public static final String OUTPUT_TEMPLATE = "%(title).80B [%(id)s].%(ext)s";

    private static final int MAX_IMAGE_BYTES = 30 * 1024 * 1024;
    private static final Set<String> YOUTUBE =
            Set.of("youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be");
    private static final Set<String> INSTAGRAM = Set.of("instagram.com", "www.instagram.com");
    private static final Set<String> HEIGHTS = Set.of("2160", "1440", "1080", "720", "480", "360");
    private static final Pattern YOUTUBE_PATH = Pattern.compile("^/(watch|(shorts|live|embed|clip)/[\\w-]+).*");
    private static final Pattern INSTAGRAM_PATH =
            Pattern.compile("^((/[\\w.]+)?/(p|reel|reels|tv)/[\\w-]+|/share/[\\w/-]+).*");

    private Rules() {
    }

    /** Returns the URL unchanged if it is a single YouTube video or Instagram post, otherwise throws. */
    public static String requireMediaUrl(String url) {
        URI uri = parse(url);
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        String path = uri.getPath() == null ? "" : uri.getPath();
        boolean ok = host.equals("youtu.be") ? path.length() > 1
                : YOUTUBE.contains(host) ? YOUTUBE_PATH.matcher(path).matches()
                : INSTAGRAM.contains(host) && INSTAGRAM_PATH.matcher(path).matches();
        if (!ok) {
            throw new IllegalArgumentException("Only YouTube video and Instagram post links are supported");
        }
        return url;
    }

    public static boolean isInstagram(String url) {
        return INSTAGRAM.contains(parse(url).getHost().toLowerCase(Locale.ROOT));
    }

    /** yt-dlp arguments that describe a link as JSON. */
    public static List<String> infoArgs(String url) {
        List<String> args = new ArrayList<>(List.of("--dump-single-json", "--no-playlist"));
        if (isInstagram(url)) {
            args.add("--ignore-no-formats-error");   // keeps image-only slides; on YouTube it would hide real failures
        }
        return args;
    }

    /**
     * yt-dlp arguments for one download.
     *
     * @param quality best, a height (2160 to 360), mp3 or m4a
     * @param item    1-based slide of a carousel, 0 for a single video
     */
    public static List<String> downloadArgs(String quality, int item) {
        List<String> args = new ArrayList<>(List.of("--no-mtime", "--no-playlist"));
        if (item > 0) {
            args.addAll(List.of("--playlist-items", Integer.toString(item)));
        }
        switch (quality) {
            case "mp3" -> args.addAll(List.of("-f", "ba/b", "-x", "--audio-format", "mp3", "--audio-quality", "0"));
            case "m4a" -> args.addAll(List.of("-f", "ba[ext=m4a]/ba/b", "-x", "--audio-format", "m4a"));
            default -> {
                if (!quality.equals("best") && !HEIGHTS.contains(quality)) {
                    throw new IllegalArgumentException("Unknown quality: " + quality);
                }
                // Resolution and fps first; H.264/AAC only breaks ties, so 4K (VP9/AV1) is still picked.
                String res = quality.equals("best") ? "res" : "res:" + quality;
                args.addAll(List.of("-f", "bv*+ba/b", "-S", res + ",fps,vcodec:h264,acodec:aac",
                        "--merge-output-format", "mp4"));
            }
        }
        return args;
    }

    /** Streams an Instagram/YouTube CDN image, re-checking the host on every redirect. */
    public static void fetchImage(String url, OutputStream out) throws IOException {
        String next = url;
        for (int hop = 0; hop < 4; hop++) {
            URL target = requireImageUrl(next).toURL();
            HttpURLConnection connection = (HttpURLConnection) target.openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(15_000);
            connection.setReadTimeout(30_000);
            connection.setRequestProperty("User-Agent", "Mozilla/5.0 SaveDesk");
            try {
                int status = connection.getResponseCode();
                if (status / 100 == 3) {
                    next = target.toURI().resolve(connection.getHeaderField("Location")).toString();
                    continue;
                }
                if (status != 200) {
                    throw new IOException("Image server answered " + status);
                }
                try (InputStream in = connection.getInputStream()) {
                    copyCapped(in, out);
                }
                return;
            } catch (java.net.URISyntaxException e) {
                throw new IOException("Bad redirect", e);
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException("Too many redirects");
    }

    public static URI requireImageUrl(String url) {
        URI uri = parse(url);
        String host = uri.getHost().toLowerCase(Locale.ROOT);
        if (!(host.endsWith(".cdninstagram.com") || host.endsWith(".fbcdn.net") || host.endsWith(".ytimg.com"))) {
            throw new IllegalArgumentException("Image host not allowed: " + host);
        }
        return uri;
    }

    /** File extension from the first bytes of an image. */
    public static String imageExtension(byte[] head) {
        if (head.length > 3 && head[0] == (byte) 0x89 && head[1] == 'P') {
            return "png";
        }
        if (head.length > 11 && head[0] == 'R' && head[8] == 'W' && head[9] == 'E') {
            return "webp";
        }
        return "jpg";
    }

    private static URI parse(String url) {
        URI uri;
        try {
            uri = URI.create(url == null ? "" : url);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Not a valid link");
        }
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null || uri.getPort() != -1) {
            throw new IllegalArgumentException("Not a valid https link");
        }
        return uri;
    }

    private static void copyCapped(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[16 * 1024];
        int total = 0;
        for (int n; (n = in.read(buffer)) > 0; ) {
            total += n;
            if (total > MAX_IMAGE_BYTES) {
                throw new IOException("Image is too large");
            }
            out.write(buffer, 0, n);
        }
    }
}
