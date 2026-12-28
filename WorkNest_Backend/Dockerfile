# WorkNest Backend — Spring Boot 4.1 / Java 21
# Build:  docker build -t worknest-backend .
# Cấu hình hoàn toàn qua biến môi trường (xem .env.example); KHÔNG đưa .env vào image.

# ---------- build ----------
FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
# Tải dependency trước để tận dụng cache layer khi chỉ sửa mã nguồn
RUN mvn -B -q dependency:go-offline
# go-offline bỏ sót hai thư viện chỉ khai báo trong annotationProcessorPaths.
# Tải trước khi COPY src để các lần sửa mã nguồn dùng lại cache này.
COPY docker/maven-settings.xml ./maven-settings.xml
RUN mvn -B -ntp -s maven-settings.xml dependency:get '-Dartifact=org.mapstruct:mapstruct-processor:${mapstruct.version}' \
    && mvn -B -ntp -s maven-settings.xml dependency:get '-Dartifact=org.projectlombok:lombok-mapstruct-binding:${lombok-mapstruct-binding.version}'
COPY src ./src
RUN mvn -B -ntp -s maven-settings.xml -DskipTests package && cp target/*.jar /src/app.jar

# ---------- runtime ----------
FROM eclipse-temurin:21-jre
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home /app worknest
WORKDIR /app
COPY --from=build /src/app.jar /app/app.jar
RUN mkdir -p /app/uploads && chown -R worknest /app
USER worknest

ENV SERVER_PORT=8080 \
    JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD curl -fsS "http://localhost:${SERVER_PORT}/actuator/health" || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
