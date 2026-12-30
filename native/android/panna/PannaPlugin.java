package io.github.nitesh123nits.panna;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Log;

import androidx.core.content.FileProvider;
import androidx.core.content.IntentCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Native half of js/files.js: Downloads, the share sheet, and files that other apps open with or share to Panna. */
@CapacitorPlugin(name = "Panna")
public class PannaPlugin extends Plugin {
    private interface Task {
        JSObject run() throws Exception;
    }

    private static final int MAX_OPENED = 50;

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    /** Links wait here until the page asks for them. Guarded by itself. */
    private final Set<Uri> waiting = new LinkedHashSet<>();

    @Override
    public void load() {
        worker.execute(() -> {
            clear(outbox());
            clear(inbox());
        });
        receive(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (receive(intent)) {
            notifyListeners("opened", new JSObject(), true);
        }
    }

    @Override
    protected void handleOnDestroy() {
        worker.shutdown();
    }

    private boolean receive(Intent intent) {
        if (intent == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) {
            return false;
        }
        List<Uri> found = new ArrayList<>();
        String action = String.valueOf(intent.getAction());
        if (action.equals(Intent.ACTION_VIEW)) {
            found.add(intent.getData());
        } else if (action.equals(Intent.ACTION_SEND)) {
            found.add(IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class));
        } else if (action.equals(Intent.ACTION_SEND_MULTIPLE)) {
            List<Uri> many = IntentCompat.getParcelableArrayListExtra(intent, Intent.EXTRA_STREAM, Uri.class);
            if (many != null) {
                found.addAll(many);
            }
        }
        boolean any = false;
        synchronized (waiting) {
            for (Uri uri : found) {
                // Only content links: a file link could be made to point at this app's own private files.
                if (uri != null && ContentResolver.SCHEME_CONTENT.equals(uri.getScheme()) && !ownProvider().equals(uri.getAuthority())
                        && waiting.size() < MAX_OPENED) {
                    any |= waiting.add(uri);
                }
            }
        }
        return any;
    }

    @PluginMethod
    public void opened(PluginCall call) {
        submit(call, () -> {
            List<Uri> uris;
            synchronized (waiting) {
                uris = new ArrayList<>(waiting);
                waiting.clear();
            }
            JSArray files = new JSArray();
            for (Uri uri : uris) {
                String name = nameOf(uri);
                File copy = new File(inbox(), UUID.randomUUID().toString());
                try (InputStream in = getContext().getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(copy)) {
                    if (in == null) {
                        throw new IOException("Nothing to read");
                    }
                    copy(in, out);
                    files.put(new JSObject().put("name", name).put("path", copy.getAbsolutePath()));
                } catch (IOException | SecurityException e) {
                    Log.w("Panna", "A shared file couldn't be read", e);
                }
            }
            return new JSObject().put("files", files);
        });
    }

    /** begin, append..., then save or share: large files cross the bridge in pieces. */
    @PluginMethod
    public void begin(PluginCall call) {
        submit(call, () -> {
            String id = UUID.randomUUID().toString();
            File file = new File(outbox(), id);
            if (!file.createNewFile()) {
                throw new IOException("Couldn't create the file");
            }
            return new JSObject().put("id", id);
        });
    }

    @PluginMethod
    public void append(PluginCall call) {
        submit(call, () -> {
            try (OutputStream out = new FileOutputStream(find(call), true)) {
                out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            }
            return new JSObject();
        });
    }

    /** Puts the file in Downloads/Panna. Before Android 10 that needs a permission, so the page shares instead. */
    @PluginMethod
    public void save(PluginCall call) {
        submit(call, () -> {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                return new JSObject().put("saved", false);
            }
            File file = find(call);
            ContentResolver resolver = getContext().getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName(call));
            values.put(MediaStore.MediaColumns.MIME_TYPE, call.getString("mime", "application/octet-stream"));
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Panna");
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) {
                throw new IOException("Downloads isn't available");
            }
            try (InputStream in = new FileInputStream(file); OutputStream out = resolver.openOutputStream(uri)) {
                if (out == null) {
                    throw new IOException("Downloads isn't available");
                }
                copy(in, out);
            } catch (IOException e) {
                resolver.delete(uri, null, null);
                throw e;
            }
            values.clear();
            values.put(MediaStore.MediaColumns.IS_PENDING, 0);
            resolver.update(uri, values, null, null);
            if (!file.delete()) {
                Log.w("Panna", "A temporary file stayed behind");
            }
            return new JSObject().put("saved", true).put("name", nameOf(uri));
        });
    }

    @PluginMethod
    public void share(PluginCall call) {
        submit(call, () -> {
            // Its own folder, so that the receiving app sees the real file name.
            File folder = new File(outbox(), "s-" + UUID.randomUUID());
            File named = new File(folder, safeName(call));
            if (!folder.mkdirs() || !find(call).renameTo(named)) {
                throw new IOException("Couldn't prepare the file");
            }
            Uri uri = FileProvider.getUriForFile(getContext(), ownProvider(), named);
            Intent send = new Intent(Intent.ACTION_SEND).setType(call.getString("mime", "*/*")).putExtra(Intent.EXTRA_STREAM, uri)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(named.getName(), uri));
            getActivity().runOnUiThread(() -> getActivity().startActivity(Intent.createChooser(send, named.getName())));
            return new JSObject();
        });
    }

    private String ownProvider() {
        return getContext().getPackageName() + ".fileprovider";
    }

    private File outbox() {
        return folder("outbox");
    }

    private File inbox() {
        return folder("inbox");
    }

    private File folder(String name) {
        File folder = new File(getContext().getCacheDir(), name);
        if (!folder.isDirectory() && !folder.mkdirs()) {
            Log.w("Panna", "Couldn't create " + name);
        }
        return folder;
    }

    private static void clear(File folder) {
        File[] files = folder.listFiles();
        if (files == null) {
            return;
        }
        for (File file : files) {
            clear(file);
            if (!file.delete()) {
                Log.w("Panna", "Couldn't clear a temporary file");
            }
        }
    }

    private File find(PluginCall call) throws IOException {
        // Parsing the id keeps a path out of it.
        File file = new File(outbox(), UUID.fromString(call.getString("id", "")).toString());
        if (!file.isFile()) {
            throw new IOException("That file is gone");
        }
        return file;
    }

    private static String safeName(PluginCall call) {
        String name = call.getString("name", "").replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").trim();
        return name.isEmpty() || name.startsWith(".") ? "document" + name : name;
    }

    private String nameOf(Uri uri) {
        try (Cursor cursor = getContext().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst() && cursor.getString(0) != null) {
                return cursor.getString(0);
            }
        } catch (RuntimeException e) {
            Log.w("Panna", "The file has no name", e);
        }
        String last = uri.getLastPathSegment();
        return last == null ? "document" : last.substring(last.lastIndexOf('/') + 1);
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        for (int n; (n = in.read(buffer)) > 0; ) {
            out.write(buffer, 0, n);
        }
    }

    private void submit(PluginCall call, Task task) {
        worker.execute(() -> {
            try {
                call.resolve(task.run());
            } catch (Exception | OutOfMemoryError e) {
                Log.e("Panna", call.getMethodName() + " failed", e);
                call.reject(e.getMessage() == null ? e.toString() : e.getMessage());
            }
        });
    }
}
