package com.backend.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public final class GuideDto {
    private GuideDto() {}

    public record Section(String heading, String body) {}
    public record Content(String title, String lead, List<Section> sections) {}

    /** Bản tóm tắt cho các danh sách, không tải toàn văn hoặc bản dịch khác. */
    public record Summary(String slug, String audience, String cover, LocalDateTime publishedAt,
                          String title, String lead, List<String> headings, int readMinutes) {}
    public record Article(String slug, String audience, String cover, LocalDateTime publishedAt,
                          String title, String lead, List<Section> sections, int readMinutes) {}

    /** Slug do máy chủ tạo. Version dùng để phát hiện hai quản trị viên sửa cùng lúc. */
    public record Edit(String audience, String cover, Boolean published, Integer version,
                       Map<String, Content> translations) {}
}
