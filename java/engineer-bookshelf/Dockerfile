# Build from the repository root, because the notes live with the web app:
#   docker build -f java/engineer-bookshelf/Dockerfile -t engineer-bookshelf-server .
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY java/engineer-bookshelf/pom.xml .
RUN mvn -B -q dependency:go-offline
COPY apps/engineer-bookshelf/public/content /content
COPY java/engineer-bookshelf/src ./src
RUN mvn -B -q -DskipTests -Dcontent.dir=/content package \
 && java -Djarmode=tools -jar target/engineer-bookshelf-server.jar extract --layers --launcher --destination /out

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 1001 app
WORKDIR /app
COPY --from=build /out/dependencies/ ./
COPY --from=build /out/spring-boot-loader/ ./
COPY --from=build /out/snapshot-dependencies/ ./
COPY --from=build /out/application/ ./
USER 1001
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "org.springframework.boot.loader.launch.JarLauncher"]
