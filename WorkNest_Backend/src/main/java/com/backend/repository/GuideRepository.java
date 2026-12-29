package com.backend.repository;

import com.backend.dto.GuideDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class GuideRepository {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;

    // Mỗi bài luôn có tiếng Việt. Chọn bản dịch đã biên tập nếu có.
    private static final String LOCALIZED = """
            FROM guide_articles a
            JOIN guide_content c ON c.slug=a.slug
              AND c.lang=COALESCE((SELECT lang FROM guide_content WHERE slug=a.slug AND lang=?), 'vi')
            """;

    public List<Summary> list(String lang, boolean admin, int limit) {
        String sql = """
                SELECT a.slug, a.audience, a.cover, a.published_at, c.title, c.summary,
                       JSON_EXTRACT(c.sections, '$[*].heading') AS headings, c.read_minutes
                """ + LOCALIZED + (admin
                ? " ORDER BY a.updated_at DESC, a.slug LIMIT ?"
                : " WHERE a.published_at IS NOT NULL ORDER BY a.published_at DESC, a.slug DESC LIMIT ?");
        return jdbc.query(sql, (rs, i) -> new Summary(
                rs.getString("slug"), rs.getString("audience"), rs.getString("cover"),
                rs.getObject("published_at", LocalDateTime.class), rs.getString("title"), rs.getString("summary"),
                List.of(json.readValue(rs.getString("headings"), String[].class)), rs.getInt("read_minutes")
        ), lang, limit);
    }

    public Optional<Article> published(String slug, String lang) {
        return jdbc.query("""
                SELECT a.slug, a.audience, a.cover, a.published_at, c.title, c.summary, c.sections, c.read_minutes
                """ + LOCALIZED + " WHERE a.slug=? AND a.published_at IS NOT NULL",
                (rs, i) -> new Article(rs.getString("slug"), rs.getString("audience"), rs.getString("cover"),
                        rs.getObject("published_at", LocalDateTime.class), rs.getString("title"), rs.getString("summary"),
                        sections(rs.getString("sections")), rs.getInt("read_minutes")), lang, slug).stream().findFirst();
    }

    public boolean isPublished(String slug) {
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS(SELECT 1 FROM guide_articles WHERE slug=? AND published_at IS NOT NULL)",
                Boolean.class, slug));
    }

    public Optional<Edit> edit(String slug) {
        return jdbc.query("""
                SELECT a.audience, a.cover, a.published_at, a.version, c.lang, c.title, c.summary, c.sections
                FROM guide_articles a JOIN guide_content c ON c.slug=a.slug WHERE a.slug=?
                """, rs -> {
            if (!rs.next()) return Optional.empty();
            Map<String, Content> translations = new LinkedHashMap<>();
            Edit edit = new Edit(rs.getString("audience"), rs.getString("cover"),
                    rs.getTimestamp("published_at") != null, rs.getInt("version"), translations);
            do {
                translations.put(rs.getString("lang"), new Content(rs.getString("title"),
                        rs.getString("summary"), sections(rs.getString("sections"))));
            } while (rs.next());
            return Optional.of(edit);
        }, slug);
    }

    private List<Section> sections(String value) {
        return List.of(json.readValue(value, Section[].class));
    }

    public void insert(String slug, Edit edit) {
        jdbc.update("""
                INSERT INTO guide_articles(slug, audience, cover, published_at)
                VALUES(?, ?, ?, IF(?, NOW(6), NULL))
                """, slug, edit.audience(), edit.cover(), edit.published());
    }

    public boolean update(String slug, Edit edit) {
        return jdbc.update("""
                UPDATE guide_articles SET audience=?, cover=?, version=version+1,
                  published_at=IF(?, COALESCE(published_at, NOW(6)), NULL)
                WHERE slug=? AND version=?
                """, edit.audience(), edit.cover(), edit.published(), slug, edit.version()) == 1;
    }

    public void saveContent(String slug, String lang, Content content, int minutes) {
        jdbc.update("""
                INSERT INTO guide_content(slug, lang, title, summary, sections, read_minutes)
                VALUES(?, ?, ?, ?, ?, ?) AS incoming
                ON DUPLICATE KEY UPDATE title=incoming.title, summary=incoming.summary,
                                        sections=incoming.sections, read_minutes=incoming.read_minutes
                """, slug, lang, content.title(), content.lead(), json.writeValueAsString(content.sections()), minutes);
    }
}
