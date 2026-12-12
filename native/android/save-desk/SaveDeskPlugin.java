package io.github.nitesh123nits.savedesk;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.util.Base64;
import android.util.Log;
import android.view.WindowManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.yausername.youtubedl_android.YoutubeDL;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(name = "SaveDesk", permissions = {
        @Permission(alias = "storage", strings = {Manifest.permission.WRITE_EXTERNAL_STORAGE})
})
public class SaveDeskPlugin extends Plugin {
    private interface Task {
        JSObject run() throws Exception;
    }

    private final ExecutorService workers = Executors.newFixedThreadPool(3);
    private final AtomicInteger downloads = new AtomicInteger();
    private Engine engine;

    @Override
    public void load() {
        engine = new Engine(getContext());
        workers.execute(() -> delete(new File(getContext().getCacheDir(), "jobs")));
    }

    @Override
    protected void handleOnDestroy() {
        workers.shutdownNow();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        String text = sharedText(intent);
        if (!text.isEmpty()) {
            notifyListeners("shared", new JSObject().put("text", text), true);
        }
    }

    @PluginMethod
    public void getSharedText(PluginCall call) {
        call.resolve(new JSObject().put("text", sharedText(getActivity().getIntent())));
    }

    @PluginMethod
    public void info(PluginCall call) {
        submit(call, () -> {
            String url = Rules.requireMediaUrl(call.getString("url"));
            return new JSObject().put("json", engine.info(url, cookies()));
        });
    }

    @PluginMethod
    public void download(PluginCall call) {
        if (!storageAllowed(call)) {
            return;
        }
        submit(call, () -> {
            String url = Rules.requireMediaUrl(call.getString("url"));
            String id = call.getString("id", UUID.randomUUID().toString());
            File dir = new File(getContext().getCacheDir(), "jobs/" + UUID.randomUUID());
            if (!dir.mkdirs()) {
                throw new IOException("No space for a temporary folder");
            }
            keepScreenOn(downloads.incrementAndGet() > 0);
            try {
                engine.download(url, Rules.downloadArgs(call.getString("quality", "best"), call.getInt("item", 0)),
                        dir, cookies(), id, (percent, line) -> notifyListeners("progress",
                                new JSObject().put("id", id).put("percent", (double) percent).put("line", line)));
                File[] files = dir.listFiles((d, name) -> !name.endsWith(".part"));
                if (files == null || files.length == 0) {
                    throw new IOException("The download produced no file");
                }
                for (File file : files) {
                    MediaSaver.save(getContext(), file, file.getName());
                }
                return new JSObject().put("name", files[0].getName());
            } finally {
                keepScreenOn(downloads.decrementAndGet() > 0);
                delete(dir);
            }
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        engine.cancel(call.getString("id", ""));
        call.resolve();
    }

    @PluginMethod
    public void fetchImages(PluginCall call) {
        submit(call, () -> {
            JSArray urls = call.getArray("urls", new JSArray());
            JSArray paths = new JSArray();
            for (int i = 0; i < urls.length(); i++) {
                paths.put(cachedImage(urls.getString(i)).getAbsolutePath());
            }
            return new JSObject().put("paths", paths);
        });
    }

    @PluginMethod
    public void saveImage(PluginCall call) {
        if (!storageAllowed(call)) {
            return;
        }
        submit(call, () -> {
            File image = cachedImage(call.getString("url"));
            byte[] head = new byte[12];
            try (InputStream in = new FileInputStream(image)) {
                if (in.read(head) < 0) {
                    throw new IOException("Empty image");
                }
            }
            String name = safeName(call.getString("name", "image.jpg"))
                    .replaceAll("\\.[a-z0-9]+$", "") + "." + Rules.imageExtension(head);
            MediaSaver.save(getContext(), image, name);
            return new JSObject().put("name", name);
        });
    }

    @PluginMethod
    public void savePdf(PluginCall call) {
        if (!storageAllowed(call)) {
            return;
        }
        submit(call, () -> {
            String name = safeName(call.getString("name", "savedesk.pdf"));
            File temp = File.createTempFile("export", ".pdf", getContext().getCacheDir());
            try {
                Files.write(temp.toPath(), Base64.decode(call.getString("base64", ""), Base64.DEFAULT));
                MediaSaver.save(getContext(), temp, name);
                return new JSObject().put("name", name);
            } finally {
                delete(temp);
            }
        });
    }

    @PluginMethod
    public void update(PluginCall call) {
        submit(call, () -> new JSObject().put("updated", engine.update()));
    }

    @PluginMethod
    public void status(PluginCall call) {
        call.resolve(new JSObject()
                .put("version", engine.version())
                .put("instagram", InstagramSession.cookieFile(getActivity()).isFile()));
    }

    @PluginMethod
    public void instagramLogin(PluginCall call) {
        getActivity().runOnUiThread(() -> InstagramSession.signIn(getActivity(), call::resolve));
    }

    @PluginMethod
    public void instagramLogout(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            InstagramSession.signOut(getActivity());
            call.resolve();
        });
    }

    @PermissionCallback
    private void storagePermission(PluginCall call) {
        if (getPermissionState("storage") != PermissionState.GRANTED) {
            call.reject("Storage permission is needed to save files");
            return;
        }
        switch (call.getMethodName()) {
            case "download" -> download(call);
            case "saveImage" -> saveImage(call);
            default -> savePdf(call);
        }
    }

    /** Android 9 and older need a runtime permission to write to public folders. */
    private boolean storageAllowed(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q || getPermissionState("storage") == PermissionState.GRANTED) {
            return true;
        }
        requestPermissionForAlias("storage", call, "storagePermission");
        return false;
    }

    private void submit(PluginCall call, Task task) {
        workers.execute(() -> {
            try {
                call.resolve(task.run());
            } catch (YoutubeDL.CanceledException e) {
                call.reject("Cancelled");
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                call.reject("Interrupted");
            } catch (Exception e) {
                Log.w("SaveDesk", call.getMethodName() + " failed", e);
                call.reject(e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
            }
        });
    }

    private File cookies() {
        return InstagramSession.cookieFile(getActivity());
    }

    private File cachedImage(String url) throws Exception {
        File folder = new File(getContext().getCacheDir(), "images");
        if (!folder.isDirectory() && !folder.mkdirs()) {
            throw new IOException("No space for previews");
        }
        byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(String.valueOf(url).getBytes(StandardCharsets.UTF_8));
        StringBuilder name = new StringBuilder();
        for (int i = 0; i < 12; i++) {
            name.append(String.format("%02x", digest[i]));
        }
        File target = new File(folder, name + ".jpg");
        if (!target.isFile()) {
            File part = File.createTempFile("image", ".part", folder);
            try (OutputStream out = new FileOutputStream(part)) {
                Rules.fetchImage(url, out);
                if (!part.renameTo(target)) {
                    throw new IOException("Could not store the image");
                }
            } finally {
                if (part.exists()) {
                    delete(part);
                }
            }
        }
        return target;
    }

    private void keepScreenOn(boolean on) {
        getActivity().runOnUiThread(() -> {
            if (on) {
                getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
    }

    /** Reads a link shared into the app and consumes it, so a reload does not fetch it again. */
    private static String sharedText(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) {
            return "";
        }
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        intent.removeExtra(Intent.EXTRA_TEXT);
        return text == null ? "" : text;
    }

    private static String safeName(String name) {
        return name.replaceAll("[\\\\/:*?\"<>|]+", " ").trim();
    }

    private static void delete(File file) {
        File[] children = file.listFiles();
        if (children != null) {
            for (File child : children) {
                delete(child);
            }
        }
        if (file.exists() && !file.delete()) {
            Log.w("SaveDesk", "Could not delete " + file);
        }
    }
}
