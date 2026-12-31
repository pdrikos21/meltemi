# syntax=docker/dockerfile:1

# ---------- Build ----------
FROM maven:3-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml ./
COPY src/main src/main
# Maven keeps its libraries between two builds, so only the first one downloads them
RUN --mount=type=cache,target=/root/.m2 mvn -B -ntp -Dmaven.test.skip=true package
RUN java -Djarmode=tools -jar target/*.jar extract --layers --destination layers --application-filename meltemi.jar

# ---------- Run ----------
FROM eclipse-temurin:25-jre-alpine
RUN adduser -S -D -H meltemi
WORKDIR /app
# The libraries change rarely, so a new version of Meltemi is a small layer on top of them
COPY --from=build /app/layers/dependencies/ ./
COPY --from=build /app/layers/spring-boot-loader/ ./
COPY --from=build /app/layers/snapshot-dependencies/ ./
COPY --from=build /app/layers/application/ ./
USER meltemi
EXPOSE 8090
HEALTHCHECK --interval=5s --timeout=5s --start-period=90s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8090/actuator/health || exit 1
# Java takes the first place, so it hears when Docker wants to stop and lets the open requests finish
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=60", "-jar", "meltemi.jar"]
