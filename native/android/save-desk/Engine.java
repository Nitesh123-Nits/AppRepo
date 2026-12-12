package io.github.nitesh123nits.savedesk;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import com.yausername.ffmpeg.FFmpeg;
import com.yausername.youtubedl_android.YoutubeDL;
import com.yausername.youtubedl_android.YoutubeDLException;
import com.yausername.youtubedl_android.YoutubeDLRequest;

import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.ReentrantReadWriteLock;

import kotlin.Unit;

/** On-device yt-dlp + ffmpeg. Jobs hold the read lock; a self-update holds the write lock. */
final class Engine {
    interface Progress {
        void on(float percent, String line);
    }

    private static final String TAG = "SaveDesk";
    private static final String UPDATED_AT = "engineUpdatedAt";

    private final Context context;
    private final SharedPreferences preferences;
    private final ReentrantReadWriteLock lock = new ReentrantReadWriteLock();
    private final ExecutorService background = Executors.newSingleThreadExecutor();
    private boolean ready;

    Engine(Context context) {
        this.context = context.getApplicationContext();
        this.preferences = this.context.getSharedPreferences("savedesk", Context.MODE_PRIVATE);
    }

    /**
     * Unpacks the runtime once and keeps yt-dlp current. The copy inside the APK goes stale quickly
     * (sites change often), so the very first run waits for an update; later ones update in the background.
     */
    private synchronized void prepare() throws Exception {
        if (ready) {
            return;
        }
        YoutubeDL.getInstance().init(context);
        FFmpeg.getInstance().init(context);
        long updatedAt = preferences.getLong(UPDATED_AT, 0);
        if (updatedAt == 0) {
            updateQuietly();
        } else if (System.currentTimeMillis() - updatedAt > TimeUnit.DAYS.toMillis(1)) {
            background.execute(this::updateQuietly);
        }
        ready = true;
    }

    private void updateQuietly() {
        try {
            update();
        } catch (Exception e) {
            Log.w(TAG, "Engine update failed; using the installed version", e);
        }
    }

    /** @return true if a newer yt-dlp was installed. */
    boolean update() throws Exception {
        YoutubeDL.getInstance().init(context);
        // never queue for the write lock: a waiting writer would also stall new lookups behind a long download
        if (!lock.writeLock().tryLock()) {
            throw new IllegalStateException("Wait for running downloads to finish, then update");
        }
        try {
            YoutubeDL.UpdateStatus status =
                    YoutubeDL.getInstance().updateYoutubeDL(context, YoutubeDL.UpdateChannel._STABLE);
            preferences.edit().putLong(UPDATED_AT, System.currentTimeMillis()).apply();
            return status == YoutubeDL.UpdateStatus.DONE;
        } finally {
            lock.writeLock().unlock();
        }
    }

    String version() {
        return YoutubeDL.getInstance().versionName(context);
    }

    String info(String url, File cookies) throws Exception {
        prepare();
        lock.readLock().lockInterruptibly();
        try {
            return YoutubeDL.getInstance().execute(request(url, Rules.infoArgs(url), cookies), null, null).getOut();
        } finally {
            lock.readLock().unlock();
        }
    }

    void download(String url, List<String> args, File outputDir, File cookies, String jobId, Progress progress)
            throws Exception {
        prepare();
        List<String> all = new ArrayList<>(args);
        all.add("-o");
        all.add(new File(outputDir, Rules.OUTPUT_TEMPLATE).getAbsolutePath());
        lock.readLock().lockInterruptibly();
        try {
            YoutubeDL.getInstance().execute(request(url, all, cookies), jobId, (percent, eta, line) -> {
                progress.on(percent, line);
                return Unit.INSTANCE;
            });
        } finally {
            lock.readLock().unlock();
        }
    }

    void cancel(String jobId) {
        YoutubeDL.getInstance().destroyProcessById(jobId);
    }

    private static YoutubeDLRequest request(String url, List<String> args, File cookies) throws YoutubeDLException {
        YoutubeDLRequest request = new YoutubeDLRequest(url);
        List<String> all = new ArrayList<>(args);
        if (cookies != null && cookies.isFile() && Rules.isInstagram(url)) {
            all.add("--cookies");
            all.add(cookies.getAbsolutePath());
        }
        request.addCommands(all);
        return request;
    }
}
