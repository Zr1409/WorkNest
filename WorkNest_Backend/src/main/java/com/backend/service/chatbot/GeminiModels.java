package com.backend.service.chatbot;

import tools.jackson.databind.JsonNode;

import java.net.http.HttpHeaders;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.regex.Pattern;

/** Trạng thái theo mô hình của một tiến trình. Không đổi khóa hay dự án Google. */
final class GeminiModels {
    private static final Pattern NAME = Pattern.compile("gemini-[a-z0-9][a-z0-9.-]{0,99}");
    private static final ZoneId PACIFIC = ZoneId.of("America/Los_Angeles");
    private final Clock clock;
    private final List<String> order;
    private final Map<String,Instant> paused = new HashMap<>();
    private Instant projectPaused = Instant.MIN;

    GeminiModels(String primary, String fallback, Clock clock) {
        this.clock = clock;
        var names = new LinkedHashSet<String>();
        if (NAME.matcher(primary.strip()).matches()) {
            names.add(primary.strip());
            for (String name : fallback.split(",")) {
                if (NAME.matcher(name.strip()).matches()) names.add(name.strip());
            }
        }
        order = List.copyOf(names);
    }

    List<String> order() { return order; }

    synchronized boolean available(String model) {
        Instant now = clock.instant();
        return !now.isBefore(projectPaused) && !now.isBefore(paused.getOrDefault(model, Instant.MIN));
    }

    synchronized void pause(String model, Duration delay) {
        paused.merge(model, clock.instant().plus(delay), GeminiModels::later);
    }

    private static Instant later(Instant first, Instant second) {
        return first.isAfter(second) ? first : second;
    }

    /** true chỉ khi lỗi có thể được xử lý bằng một mô hình khác. */
    synchronized boolean onFailure(String model, int status, HttpHeaders headers, JsonNode error) {
        Instant now = clock.instant();
        boolean local = status == 429 || status == 404 || status == 408 || status >= 500;
        boolean daily = false;
        Instant until = headers.firstValue("Retry-After").map(value -> retryTime(value, now)).orElse(now);
        if (error != null) {
            for (JsonNode detail : error.path("details")) {
                String delay = detail.path("retryDelay").asString("");
                if (delay.endsWith("s")) until = later(until,retryTime(delay.substring(0,delay.length()-1),now));
                for (JsonNode v : detail.path("violations")) {
                    String id = v.path("quotaId").asString("").toLowerCase(Locale.ROOT);
                    String metric = v.path("quotaMetric").asString("").toLowerCase(Locale.ROOT);
                    daily |= id.contains("perday") || metric.contains("per_day");
                    if ((id.contains("perproject") || id.contains("peruser")) && !id.contains("model")
                            && !v.path("quotaDimensions").has("model")) local = false;
                }
            }
            String message = error.path("message").asString("").toLowerCase(Locale.ROOT);
            daily |= message.contains("perday") || message.contains("per day") || message.contains("per_day");
            // Lời nhắc chung "check your plan and billing details" cũng xuất hiện khi chỉ một model hết lượt.
            if (message.contains("spend limit") || message.contains("spending limit") || message.contains("spend-based")
                    || message.contains("billing account") || message.contains("budget exceeded")
                    || message.contains("project-wide") || message.contains("insufficient credits")) local = false;
        }
        if (status == 429 && daily) {
            Instant reset = now.atZone(PACIFIC).toLocalDate().plusDays(1).atStartOfDay(PACIFIC).toInstant();
            until = later(until,reset);
        }
        if (!until.isAfter(now)) until = now.plusSeconds(status == 404 ? 3600 : 60);
        if (local) paused.merge(model,until,GeminiModels::later);
        else projectPaused = later(projectPaused,until);
        return local;
    }

    private static Instant retryTime(String value, Instant now) {
        try {
            if (value.matches("[0-9]{1,9}(\\.[0-9]{1,9})?"))
                return now.plusSeconds((long)Math.ceil(Double.parseDouble(value)));
            return ZonedDateTime.parse(value, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant();
        } catch (DateTimeException ignored) {
            return now;
        }
    }
}
