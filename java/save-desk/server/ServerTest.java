package io.github.nitesh123nits.savedesk;

import java.io.IOException;
import java.net.Socket;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.List;
import java.util.Set;

/** Dependency-free tests; yt-dlp is replaced by a shell script. Run: bash java/save-desk/test.sh */
public final class ServerTest {
    private static final HttpClient CLIENT = HttpClient.newHttpClient();
    private static int checks;

    public static void main(String[] args) throws Exception {
        rules();
        server();
        System.out.println("OK: " + checks + " checks");
    }

    private static void rules() {
        for (String good : List.of("https://youtu.be/abc", "https://www.youtube.com/watch?v=abc",
                "https://youtube.com/shorts/a-b_c", "https://www.instagram.com/p/AbC/",
                "https://instagram.com/some.user/reel/AbC/")) {
            check(Rules.requireMediaUrl(good).equals(good), good);
        }
        for (String bad : List.of("http://youtu.be/abc", "https://youtube.com.evil.com/watch?v=1", "file:///etc/passwd",
                "https://a@youtube.com/watch?v=1", "https://youtube.com/playlist?list=1", "--exec=id", "",
                "https://instagram.com/someone")) {
            rejects(() -> Rules.requireMediaUrl(bad), bad);
        }
        for (String bad : List.of("https://localhost/a", "https://169.254.169.254/x", "http://a.fbcdn.net/x",
                "https://evilfbcdn.net/x")) {
            rejects(() -> Rules.requireImageUrl(bad), bad);
        }
        check(Rules.downloadArgs("1080", 0).contains("res:1080,fps,vcodec:h264,acodec:aac"), "height cap");
        check(Rules.downloadArgs("mp3", 3).containsAll(List.of("--playlist-items", "3", "mp3")), "audio slide");
        check(Rules.infoArgs("https://instagram.com/p/a/").contains("--ignore-no-formats-error"), "image slides");
        check(!Rules.infoArgs("https://youtu.be/a").contains("--ignore-no-formats-error"), "youtube errors surface");
        rejects(() -> Rules.downloadArgs("1;rm -rf /", 0), "bad quality");
    }

    private static void server() throws Exception {
        Path dir = Files.createTempDirectory("savedesk-test");
        Path web = Files.createDirectory(dir.resolve("web"));
        Files.writeString(web.resolve("index.html"), "<h1>SaveDesk</h1>");
        Files.writeString(dir.resolve("secret.txt"), "secret");
        Path fake = dir.resolve("yt-dlp");
        Files.writeString(fake, """
                #!/bin/sh
                out=""
                while [ $# -gt 0 ]; do
                  case "$1" in -o) out="$2"; shift;; --dump-single-json) echo '{"id":"v1"}'; exit 0;; esac
                  shift
                done
                printf 'movie' > "$(dirname "$out")/My clip.mp4"
                """);
        Files.setPosixFilePermissions(fake, PosixFilePermissions.fromString("rwx------"));

        var config = new Server.Config("127.0.0.1", 0, "", Set.of("https://ok.example"), web, fake.toString(), 2);
        try (Server server = new Server(config)) {
            server.start();
            String base = "http://127.0.0.1:" + server.port();
            String url = "url=" + URLEncoder.encode("https://youtu.be/abc", StandardCharsets.UTF_8);

            check(get(base + "/").body().contains("SaveDesk"), "static index");
            check(get(base + "/api/info?" + url).body().contains("\"v1\""), "info json");
            var file = get(base + "/api/download?quality=720&" + url);
            check(file.body().equals("movie"), "file body");
            check(file.headers().firstValue("Content-Disposition").orElse("").endsWith("My%20clip.mp4"), "name");
            check(get(base + "/api/info?url=https://example.com/x").statusCode() == 400, "other hosts");
            check(get(base + "/api/image?src=https://127.0.0.1/x").statusCode() == 400, "ssrf");
            check(get(base + "/%2e%2e/secret.txt").statusCode() == 404, "traversal");
            check(get(base + "/api/health", "Origin", "https://evil.example").statusCode() == 403, "bad origin");
            check(get(base + "/api/health", "Origin", "https://ok.example").statusCode() == 200, "allowed origin");
            check(get(base + "/api/health", "Sec-Fetch-Site", "cross-site").statusCode() == 403, "cross-site");
            try (Socket socket = new Socket("127.0.0.1", server.port())) {
                socket.getOutputStream().write("GET /api/health HTTP/1.1\r\nHost: evil.example\r\nConnection: close\r\n\r\n"
                        .getBytes(StandardCharsets.US_ASCII));
                String reply = new String(socket.getInputStream().readNBytes(12), StandardCharsets.US_ASCII);
                check(reply.endsWith("403"), "dns rebinding");
            }
        }
        var secured = new Server.Config("127.0.0.1", 0, "s3cret", Set.of(), web, fake.toString(), 2);
        try (Server server = new Server(secured)) {
            server.start();
            String base = "http://127.0.0.1:" + server.port() + "/api/health";
            check(get(base).statusCode() == 401, "token required");
            check(get(base + "?token=s3cret").statusCode() == 200, "token accepted");
        }
        try {
            new Server(new Server.Config("0.0.0.0", 0, "", Set.of(), web, fake.toString(), 2)).close();
            check(false, "public bind without token");
        } catch (IllegalStateException expected) {
            check(true, "public bind without token");
        }
    }

    private static HttpResponse<String> get(String uri, String... header) throws IOException, InterruptedException {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(uri));
        if (header.length == 2) {
            request.header(header[0], header[1]);
        }
        return CLIENT.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static void rejects(Runnable action, String label) {
        try {
            action.run();
            check(false, "should reject " + label);
        } catch (IllegalArgumentException expected) {
            check(true, label);
        }
    }

    private static void check(boolean condition, String label) {
        if (!condition) {
            throw new AssertionError(label);
        }
        checks++;
    }
}
