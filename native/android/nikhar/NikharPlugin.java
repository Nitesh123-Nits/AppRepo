package io.github.nitesh123nits.nikhar;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.WindowManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Native half of js/engine.js: the model, the gallery and keeping the screen on. */
@CapacitorPlugin(name = "Nikhar")
public class NikharPlugin extends Plugin {
    private interface Task {
        JSObject run() throws Exception;
    }

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private Enhancer enhancer;

    @Override
    public void load() {
        enhancer = new Enhancer(getContext().getAssets());
    }

    @Override
    protected void handleOnDestroy() {
        worker.execute(() -> {
            try {
                enhancer.close();
            } catch (Exception e) {
                Log.w("Nikhar", "Closing the model failed", e);
            }
        });
        worker.shutdown();
    }

    @PluginMethod
    public void start(PluginCall call) {
        call.resolve(new JSObject().put("threads", enhancer.threads()));
    }

    @PluginMethod
    public void tile(PluginCall call) {
        submit(call, () -> {
            byte[] rgb = Base64.decode(call.getString("rgb", ""), Base64.DEFAULT);
            byte[] out = enhancer.run(call.getString("model", ""), rgb, call.getInt("tw", 0), call.getInt("th", 0),
                    call.getInt("w", 0), call.getInt("h", 0), call.getInt("shrink", 0));
            return new JSObject().put("rgb", Base64.encodeToString(out, Base64.NO_WRAP));
        });
    }

    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) {
                getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            call.resolve();
        });
    }

    /** Moves a file from the app's cache to Pictures/Nikhar. Before Android 10 that needs a permission, so the page shares instead. */
    @PluginMethod
    public void save(PluginCall call) {
        submit(call, () -> {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                return new JSObject().put("saved", false);
            }
            File cache = getContext().getCacheDir().getCanonicalFile();
            File file = new File(String.valueOf(Uri.parse(call.getString("uri", "")).getPath())).getCanonicalFile();
            if (!cache.equals(file.getParentFile())) {
                throw new IOException("Not a file this app made");
            }
            toGallery(file, call.getString("name", file.getName()));
            if (!file.delete()) {
                Log.w("Nikhar", "Temporary file not deleted");
            }
            return new JSObject().put("saved", true);
        });
    }

    private void toGallery(File file, String name) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, name.endsWith(".png") ? "image/png" : "image/jpeg");
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Nikhar");
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri target = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
        if (target == null) {
            throw new IOException("Android refused to create the photo");
        }
        try (InputStream in = new FileInputStream(file); OutputStream out = resolver.openOutputStream(target)) {
            if (out == null) {
                throw new IOException("Cannot write the photo");
            }
            byte[] buffer = new byte[64 * 1024];
            for (int n; (n = in.read(buffer)) > 0; ) {
                out.write(buffer, 0, n);
            }
        } catch (IOException e) {
            resolver.delete(target, null, null);
            throw e;
        }
        values.clear();
        values.put(MediaStore.MediaColumns.IS_PENDING, 0);
        resolver.update(target, values, null, null);
    }

    private void submit(PluginCall call, Task task) {
        worker.execute(() -> {
            try {
                call.resolve(task.run());
            } catch (Exception | OutOfMemoryError | LinkageError e) {
                Log.e("Nikhar", call.getMethodName() + " failed", e);
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }
}
