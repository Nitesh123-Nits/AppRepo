package io.github.nitesh123nits.savedesk;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Dialog;
import android.net.Uri;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/**
 * Optional sign-in with the user's own Instagram account. The password is typed into Instagram's page;
 * only the resulting cookies are kept, in app-private storage that is never backed up.
 */
final class InstagramSession {
    private static final String HOME = "https://www.instagram.com/";

    private InstagramSession() {
    }

    static File cookieFile(Activity activity) {
        return new File(activity.getNoBackupFilesDir(), "instagram-cookies.txt");
    }

    @SuppressLint("SetJavaScriptEnabled")
    static void signIn(Activity activity, Runnable done) {
        Dialog dialog = new Dialog(activity, android.R.style.Theme_DeviceDefault_NoActionBar);
        WebView web = new WebView(activity);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                String host = String.valueOf(url.getHost());
                boolean trusted = "https".equals(url.getScheme())
                        && (host.equals("instagram.com") || host.endsWith(".instagram.com")
                        || host.equals("facebook.com") || host.endsWith(".facebook.com"));
                return !trusted;
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                if (store(activity)) {
                    dialog.dismiss();
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (store(activity)) {
                    dialog.dismiss();
                }
            }
        });
        dialog.setContentView(web);
        dialog.setOnDismissListener(d -> {
            web.destroy();
            done.run();
        });
        dialog.show();
        web.loadUrl(HOME + "accounts/login/");
    }

    static void signOut(Activity activity) {
        CookieManager manager = CookieManager.getInstance();
        String cookies = manager.getCookie(HOME);
        if (cookies != null) {
            for (String cookie : cookies.split(";")) {
                String name = cookie.split("=", 2)[0].trim();
                manager.setCookie(HOME, name + "=; Max-Age=0; Path=/; Domain=.instagram.com");
                manager.setCookie(HOME, name + "=; Max-Age=0; Path=/");
            }
        }
        manager.flush();
        File file = cookieFile(activity);
        if (file.exists() && !file.delete()) {
            throw new IllegalStateException("Could not delete the saved session");
        }
    }

    /** Writes the cookies in the Netscape format yt-dlp reads, once a session cookie exists. */
    private static boolean store(Activity activity) {
        String cookies = CookieManager.getInstance().getCookie(HOME);
        if (cookies == null || !cookies.contains("sessionid=")) {
            return false;
        }
        long expiry = System.currentTimeMillis() / 1000 + 90L * 24 * 3600;
        StringBuilder text = new StringBuilder("# Netscape HTTP Cookie File\n");
        for (String cookie : cookies.split(";")) {
            String[] pair = cookie.trim().split("=", 2);
            if (pair.length == 2) {
                text.append(".instagram.com\tTRUE\t/\tTRUE\t").append(expiry).append('\t')
                        .append(pair[0]).append('\t').append(pair[1]).append('\n');
            }
        }
        try {
            Files.write(cookieFile(activity).toPath(), text.toString().getBytes(StandardCharsets.UTF_8));
            return true;
        } catch (IOException e) {
            return false;
        }
    }
}
