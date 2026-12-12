package io.github.nitesh123nits.savedesk;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;

/** Copies a finished file into the public Movies, Music, Pictures or Download folder, under SaveDesk/. */
final class MediaSaver {
    private static final String FOLDER = "SaveDesk";

    private MediaSaver() {
    }

    static void save(Context context, File source, String name) throws IOException {
        String mime = mime(name);
        String directory = mime.startsWith("video/") ? Environment.DIRECTORY_MOVIES
                : mime.startsWith("audio/") ? Environment.DIRECTORY_MUSIC
                : mime.startsWith("image/") ? Environment.DIRECTORY_PICTURES
                : Environment.DIRECTORY_DOWNLOADS;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            saveScoped(context, source, name, mime, directory);
        } else {
            saveLegacy(context, source, name, mime, directory);
        }
    }

    private static void saveScoped(Context context, File source, String name, String mime, String directory)
            throws IOException {
        Uri collection = mime.startsWith("video/") ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                : mime.startsWith("audio/") ? MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
                : mime.startsWith("image/") ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        ContentResolver resolver = context.getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, directory + "/" + FOLDER);
        values.put(MediaStore.MediaColumns.IS_PENDING, 1);
        Uri target = resolver.insert(collection, values);
        if (target == null) {
            throw new IOException("Android refused to create " + name);
        }
        try (OutputStream out = resolver.openOutputStream(target)) {
            copy(source, out);
        } catch (IOException e) {
            resolver.delete(target, null, null);
            throw e;
        }
        values.clear();
        values.put(MediaStore.MediaColumns.IS_PENDING, 0);
        resolver.update(target, values, null, null);
    }

    @SuppressWarnings("deprecation")
    private static void saveLegacy(Context context, File source, String name, String mime, String directory)
            throws IOException {
        File folder = new File(Environment.getExternalStoragePublicDirectory(directory), FOLDER);
        if (!folder.isDirectory() && !folder.mkdirs()) {
            throw new IOException("Cannot create " + folder);
        }
        File target = new File(folder, name);
        for (int i = 1; target.exists(); i++) {
            target = new File(folder, i + " " + name);
        }
        try (OutputStream out = new FileOutputStream(target)) {
            copy(source, out);
        }
        MediaScannerConnection.scanFile(context, new String[] {target.getAbsolutePath()}, new String[] {mime}, null);
    }

    private static void copy(File source, OutputStream out) throws IOException {
        if (out == null) {
            throw new IOException("Cannot write the file");
        }
        try (InputStream in = new FileInputStream(source)) {
            byte[] buffer = new byte[64 * 1024];
            for (int n; (n = in.read(buffer)) > 0; ) {
                out.write(buffer, 0, n);
            }
        }
    }

    private static String mime(String name) {
        String extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        return switch (extension) {
            case "mp4" -> "video/mp4";
            case "webm" -> "video/webm";
            case "mkv" -> "video/x-matroska";
            case "mp3" -> "audio/mpeg";
            case "m4a" -> "audio/mp4";
            case "jpg" -> "image/jpeg";
            case "png" -> "image/png";
            case "webp" -> "image/webp";
            case "pdf" -> "application/pdf";
            default -> "application/octet-stream";
        };
    }
}
