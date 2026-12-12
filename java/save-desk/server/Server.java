package io.github.nitesh123nits.savedesk;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.stream.Stream;

/** Web backend for SaveDesk: serves the PWA and runs yt-dlp. JDK only, one virtual thread per request. */
public final class Server implements AutoCloseable {
    private static final Logger LOG = Logger.getLogger("savedesk");
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html; charset=utf-8", "js", "text/javascript", "css", "text/css",
            "png", "image/png", "webmanifest", "application/manifest+json", "mp4", "video/mp4",
            "mp3", "audio/mpeg", "m4a", "audio/mp4", "webm", "video/webm", "mkv", "video/x-matroska");

    public record Config(String bind, int port, String token, Set<String> origins, Path webRoot,
                         String ytDlp, int maxJobs) {
        static Config fromEnv() {
            String origins = env("SAVEDESK_ORIGINS", "");
            return new Config(env("SAVEDESK_BIND", "127.0.0.1"), Integer.parseInt(env("SAVEDESK_PORT", "8787")),
                    env("SAVEDESK_TOKEN", ""), origins.isBlank() ? Set.of() : Set.of(origins.split(",")),
                    Path.of(env("SAVEDESK_WEB", "apps/save-desk")), env("SAVEDESK_YTDLP", "yt-dlp"), 2);
        }

        private static String env(String key, String fallback) {
            return System.getenv().getOrDefault(key, fallback);
        }
    }

    private static final class HttpError extends RuntimeException {
        private static final long serialVersionUID = 1L;
        private final int status;

        HttpError(int status, String message) {
            super(message);
            this.status = status;
        }
    }

    private final Config config;
    private final HttpServer http;
    private final Semaphore jobs;
    private final boolean loopback;

    public Server(Config config) throws IOException {
        InetAddress address = InetAddress.getByName(config.bind());
        this.loopback = address.isLoopbackAddress();
        if (!loopback && config.token().isBlank()) {
            throw new IllegalStateException("Set SAVEDESK_TOKEN before listening on " + config.bind());
        }
        this.config = config;
        this.jobs = new Semaphore(config.maxJobs());
        this.http = HttpServer.create(new InetSocketAddress(address, config.port()), 0);
        http.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        http.createContext("/", this::handle);
    }

    public static void main(String[] args) throws IOException {
        Server server = new Server(Config.fromEnv());
        server.start();
        LOG.info(() -> "SaveDesk on http://" + server.config.bind() + ":" + server.port());
    }

    public void start() {
        http.start();
    }

    public int port() {
        return http.getAddress().getPort();
    }

    @Override
    public void close() {
        http.stop(0);
    }

    private void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            try {
                route(exchange);
            } catch (HttpError e) {
                text(exchange, e.status, e.getMessage());
            } catch (IllegalArgumentException e) {
                text(exchange, 400, e.getMessage());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                text(exchange, 503, "Server is shutting down");
            } catch (IOException e) {
                LOG.log(Level.WARNING, "Request failed", e);
                if (exchange.getResponseCode() == -1) {
                    text(exchange, 502, e.getMessage());
                }
            }
        }
    }

    private void route(HttpExchange exchange) throws IOException, InterruptedException {
        guardHost(exchange);
        String path = exchange.getRequestURI().getPath();
        boolean preflight = exchange.getRequestMethod().equals("OPTIONS");
        if (!preflight && !exchange.getRequestMethod().equals("GET")) {
            throw new HttpError(405, "Method not allowed");
        }
        if (!path.startsWith("/api/")) {
            serveStatic(exchange, path);
            return;
        }
        guardOrigin(exchange);
        if (preflight) {
            exchange.getResponseHeaders().set("Access-Control-Allow-Private-Network", "true");
            exchange.sendResponseHeaders(204, -1);
            return;
        }
        Map<String, String> query = query(exchange);
        guardToken(query);
        switch (path) {
            case "/api/health" -> text(exchange, 200, "ok");
            case "/api/info" -> info(exchange, query);
            case "/api/download" -> download(exchange, query);
            case "/api/image" -> image(exchange, query);
            default -> throw new HttpError(404, "Not found");
        }
    }

    /** Blocks DNS rebinding: a loopback server must be addressed by a loopback name. */
    private void guardHost(HttpExchange exchange) {
        String host = exchange.getRequestHeaders().getFirst("Host");
        if (loopback && (host == null || !host.matches("(localhost|127\\.0\\.0\\.1|\\[::1])(:\\d+)?"))) {
            throw new HttpError(403, "Unknown host");
        }
    }

    /** Stops other websites from driving the server through the user's browser. */
    private void guardOrigin(HttpExchange exchange) {
        String origin = exchange.getRequestHeaders().getFirst("Origin");
        if (origin == null) {
            if ("cross-site".equals(exchange.getRequestHeaders().getFirst("Sec-Fetch-Site"))) {
                throw new HttpError(403, "Cross-site request refused");
            }
            return;
        }
        String host = exchange.getRequestHeaders().getFirst("Host");
        boolean sameOrigin = origin.equals("http://" + host) || origin.equals("https://" + host);
        if (!sameOrigin && !config.origins().contains(origin)) {
            throw new HttpError(403, "Origin not allowed");
        }
        exchange.getResponseHeaders().set("Access-Control-Allow-Origin", origin);
        exchange.getResponseHeaders().set("Access-Control-Expose-Headers", "Content-Disposition");
        exchange.getResponseHeaders().set("Vary", "Origin");
    }

    private void guardToken(Map<String, String> query) {
        if (config.token().isBlank()) {
            return;
        }
        byte[] given = query.getOrDefault("token", "").getBytes(StandardCharsets.UTF_8);
        if (!MessageDigest.isEqual(given, config.token().getBytes(StandardCharsets.UTF_8))) {
            throw new HttpError(401, "Wrong or missing access token");
        }
    }

    private void info(HttpExchange exchange, Map<String, String> query) throws IOException, InterruptedException {
        String url = Rules.requireMediaUrl(query.get("url"));
        Path dir = Files.createTempDirectory("savedesk-info");
        try {
            byte[] json = Files.readAllBytes(run(dir, Rules.infoArgs(url), url, 2));
            send(exchange, 200, "application/json", json);
        } finally {
            delete(dir);
        }
    }

    private void download(HttpExchange exchange, Map<String, String> query) throws IOException, InterruptedException {
        String url = Rules.requireMediaUrl(query.get("url"));
        int item = Integer.parseInt(query.getOrDefault("item", "0"));
        List<String> args = new ArrayList<>(Rules.downloadArgs(query.getOrDefault("quality", "best"), item));
        Path dir = Files.createTempDirectory("savedesk-job");
        try {
            Path output = Files.createDirectory(dir.resolve("out"));
            args.addAll(List.of("-o", output.resolve(Rules.OUTPUT_TEMPLATE).toString()));
            run(dir, args, url, 30);
            Path file;
            try (Stream<Path> files = Files.list(output)) {
                file = files.filter(f -> !f.toString().endsWith(".part"))
                        .max(Comparator.comparingLong(f -> f.toFile().length()))
                        .orElseThrow(() -> new HttpError(502, "yt-dlp produced no file"));
            }
            String name = file.getFileName().toString();
            String encoded = URLEncoder.encode(name, StandardCharsets.UTF_8).replace("+", "%20");
            exchange.getResponseHeaders().set("Content-Type", type(name));
            exchange.getResponseHeaders().set("Content-Disposition", "attachment; filename*=UTF-8''" + encoded);
            exchange.sendResponseHeaders(200, Files.size(file));
            try (OutputStream out = exchange.getResponseBody()) {
                Files.copy(file, out);
            }
        } finally {
            delete(dir);
        }
    }

    private void image(HttpExchange exchange, Map<String, String> query) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        Rules.fetchImage(query.get("src"), bytes);
        byte[] body = bytes.toByteArray();
        String extension = Rules.imageExtension(body);
        send(exchange, 200, "image/" + (extension.equals("jpg") ? "jpeg" : extension), body);
    }

    /** Runs yt-dlp with an argument list (no shell) and returns the file holding its stdout. */
    private Path run(Path dir, List<String> args, String url, int timeoutMinutes)
            throws IOException, InterruptedException {
        if (!jobs.tryAcquire()) {
            throw new HttpError(429, "Server is busy, try again in a moment");
        }
        try {
            List<String> command = new ArrayList<>();
            command.add(config.ytDlp());
            command.addAll(args);
            command.add("--");
            command.add(url);
            Path stdout = dir.resolve("stdout");
            Path stderr = dir.resolve("stderr");
            Process process = new ProcessBuilder(command)
                    .redirectOutput(stdout.toFile()).redirectError(stderr.toFile()).start();
            try {
                if (!process.waitFor(timeoutMinutes, TimeUnit.MINUTES)) {
                    throw new HttpError(504, "Timed out");
                }
            } finally {
                if (process.isAlive()) {
                    process.descendants().forEach(ProcessHandle::destroy);
                    process.destroy();
                }
            }
            if (process.exitValue() != 0) {
                String errors = Files.readString(stderr);
                LOG.warning(() -> "yt-dlp failed: " + errors);
                throw new HttpError(502, errors.substring(Math.max(0, errors.length() - 1000)));
            }
            return stdout;
        } finally {
            jobs.release();
        }
    }

    private void serveStatic(HttpExchange exchange, String path) throws IOException {
        Path root = config.webRoot().toAbsolutePath().normalize();
        Path file = root.resolve(path.equals("/") ? "index.html" : path.substring(1)).normalize();
        String relative = file.startsWith(root) ? root.relativize(file).toString() : "..";
        if (relative.startsWith("..") || relative.startsWith("tests") || !Files.isRegularFile(file)) {
            throw new HttpError(404, "Not found");
        }
        send(exchange, 200, type(file.getFileName().toString()), Files.readAllBytes(file));
    }

    private static Map<String, String> query(HttpExchange exchange) {
        Map<String, String> result = new HashMap<>();
        String raw = exchange.getRequestURI().getRawQuery();
        if (raw != null) {
            Arrays.stream(raw.split("&")).map(pair -> pair.split("=", 2)).filter(pair -> pair.length == 2)
                    .forEach(pair -> result.put(decode(pair[0]), decode(pair[1])));
        }
        return result;
    }

    private static String decode(String value) {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private static String type(String name) {
        return TYPES.getOrDefault(name.substring(name.lastIndexOf('.') + 1), "application/octet-stream");
    }

    private static void text(HttpExchange exchange, int status, String body) throws IOException {
        send(exchange, status, "text/plain; charset=utf-8",
                String.valueOf(body).getBytes(StandardCharsets.UTF_8));
    }

    private static void send(HttpExchange exchange, int status, String type, byte[] body) throws IOException {
        exchange.getResponseHeaders().set("Content-Type", type);
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(body);
        }
    }

    private static void delete(Path dir) {
        try (Stream<Path> paths = Files.walk(dir)) {
            paths.sorted(Comparator.reverseOrder()).forEach(p -> {
                if (!p.toFile().delete()) {
                    LOG.fine(() -> "Could not delete " + p);
                }
            });
        } catch (IOException e) {
            LOG.log(Level.WARNING, "Cleanup failed for " + dir, e);
        }
    }
}
