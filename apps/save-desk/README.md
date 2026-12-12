# SaveDesk

Save YouTube videos and Instagram reels/posts, and turn carousel posts (or your own screenshots) into a PDF.
Download only content you own or have permission to save; both sites' terms restrict downloading.

## Android
Install the APK from Releases. Paste a link, or use **Share → SaveDesk** in YouTube/Instagram.
Files land in `Movies/`, `Music/`, `Pictures/` and `Download/SaveDesk`. Keep the app open while downloading.

- The first link takes longer: the engine unpacks and updates itself. If a site breaks, tap **Settings → Update download engine**.
- Some Instagram posts need **Settings → Sign in to Instagram**. Cookies stay on the phone. Automated access can get an account restricted, so sign in only if needed.
- arm64 phones only.

## Web
A browser cannot download from these sites by itself, so run the server (it also serves the app):

```bash
docker build -f java/save-desk/Dockerfile -t savedesk .
docker run --rm -p 127.0.0.1:8787:8787 -e SAVEDESK_TOKEN=choose-a-long-secret savedesk
# open http://localhost:8787 and enter the token under Settings
```

Without Docker (JDK 21, `yt-dlp[default]`, ffmpeg and [Deno](https://deno.com) installed):

```bash
cd java/save-desk && javac -d out core/*.java server/Server.java && cd ../..
java -cp java/save-desk/out io.github.nitesh123nits.savedesk.Server   # http://localhost:8787
```

| Variable | Default | |
|---|---|---|
| `SAVEDESK_BIND` / `SAVEDESK_PORT` | `127.0.0.1` / `8787` | a non-loopback address requires a token |
| `SAVEDESK_TOKEN` | empty | access token |
| `SAVEDESK_ORIGINS` | empty | extra allowed origins, e.g. `https://nitesh123-nits.github.io` |

Run it at home, not on a cloud VM: YouTube commonly blocks data-centre addresses.

## Code
`js/core.js` pure logic and PDF writer · `js/backend.js` Android vs web · `native/android/save-desk/` plugin ·
`java/save-desk/core/Rules.java` rules shared by both · `java/save-desk/server/` web server.

Tests: `node --test apps/save-desk/tests/*.test.js` and `bash java/save-desk/test.sh`.

## Licence
The Android build includes [youtubedl-android](https://github.com/yausername/youtubedl-android) and FFmpeg,
so SaveDesk (this folder, `java/save-desk` and `native/android/save-desk`) is licensed under GPL-3.0.
