# Build from the repo root:  docker build -f java/save-desk/Dockerfile -t savedesk .
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY java/save-desk/core core
COPY java/save-desk/server/Server.java server/
RUN javac -d out core/*.java server/Server.java && jar --create --file savedesk.jar --main-class io.github.nitesh123nits.savedesk.Server -C out .

FROM eclipse-temurin:21-jre
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg python3-venv && rm -rf /var/lib/apt/lists/* \
 && python3 -m venv /opt/yt && /opt/yt/bin/pip install --no-cache-dir "yt-dlp[default,curl-cffi]"
# yt-dlp needs a JavaScript runtime for YouTube
COPY --from=denoland/deno:bin /deno /usr/local/bin/deno
COPY --from=build /src/savedesk.jar /app/
COPY apps/save-desk /app/web
ENV SAVEDESK_BIND=0.0.0.0 SAVEDESK_WEB=/app/web SAVEDESK_YTDLP=/opt/yt/bin/yt-dlp
RUN useradd --system --create-home savedesk
USER savedesk
EXPOSE 8787
ENTRYPOINT ["java", "-jar", "/app/savedesk.jar"]
