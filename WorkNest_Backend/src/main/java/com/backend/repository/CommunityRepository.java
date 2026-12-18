package com.backend.repository;

import com.backend.dto.response.community.CommunityResponse.Comment;
import com.backend.dto.response.community.CommunityResponse.Post;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import org.springframework.jdbc.support.GeneratedKeyHolder;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Optional;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Mọi giá trị đi qua tham số '?'. */
@Repository
@RequiredArgsConstructor
public class CommunityRepository {

    private final JdbcTemplate jdbc;

    private static String marks(int size) {
        return String.join(",", Collections.nCopies(size, "?"));
    }

    public Map<String, Long> likeCounts(List<String> targets) {
        return counts("community_likes", targets);
    }

    public Map<String, Long> commentCounts(List<String> targets) {
        return counts("community_comments", targets);
    }

    private Map<String, Long> counts(String table, List<String> targets) {
        Map<String, Long> result = new HashMap<>();
        if (targets.isEmpty()) return result;
        jdbc.query("SELECT target, COUNT(*) n FROM " + table + " WHERE target IN (" + marks(targets.size()) + ") GROUP BY target",
                rs -> {
                    result.put(rs.getString("target"), rs.getLong("n"));
                }, targets.toArray());
        return result;
    }

    public Set<String> liked(Long userId, List<String> targets) {
        if (targets.isEmpty()) return Set.of();
        Object[] args = new Object[targets.size() + 1];
        args[0] = userId;
        for (int i = 0; i < targets.size(); i++) args[i + 1] = targets.get(i);
        return new HashSet<>(jdbc.queryForList(
                "SELECT target FROM community_likes WHERE user_id = ? AND target IN (" + marks(targets.size()) + ")",
                String.class, args));
    }

    public List<String> follows(Long userId) {
        return jdbc.queryForList("SELECT target FROM community_follows WHERE user_id = ?", String.class, userId);
    }

    public void like(Long userId, String target) {
        jdbc.update("INSERT INTO community_likes (user_id, target) VALUES (?, ?) ON DUPLICATE KEY UPDATE target = target",
                userId, target);
    }

    public void unlike(Long userId, String target) {
        jdbc.update("DELETE FROM community_likes WHERE user_id = ? AND target = ?", userId, target);
    }

    public void follow(Long userId, String target) {
        jdbc.update("INSERT INTO community_follows (user_id, target) VALUES (?, ?) ON DUPLICATE KEY UPDATE target = target",
                userId, target);
    }

    public void unfollow(Long userId, String target) {
        jdbc.update("DELETE FROM community_follows WHERE user_id = ? AND target = ?", userId, target);
    }

    public boolean exists(String kind, Long id) {
        String table = switch (kind) {
            case "job" -> "job";
            case "profile", "person" -> "freelancer";
            case "company" -> "client";
            case "post" -> "community_posts";
            default -> null;
        };
        if (table == null) return false;
        if ("community_posts".equals(table)) {
            Long n = jdbc.queryForObject("SELECT COUNT(*) FROM community_posts WHERE id = ? AND deleted_at IS NULL", Long.class, id);
            return n != null && n > 0;
        }
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE id = ?", Long.class, id);
        return n != null && n > 0;
    }

    /** 100 bình luận mới nhất, trả theo thứ tự cũ tới mới. */
    public List<Comment> comments(String target, Long viewerId, boolean admin) {
        return jdbc.query("""
                SELECT * FROM (
                  SELECT c.id, c.user_id, c.body, c.created_at,
                         TRIM(CONCAT(COALESCE(u.last_name, ''), ' ', COALESCE(u.first_name, ''))) name, u.image
                  FROM community_comments c JOIN users u ON u.id = c.user_id
                  WHERE c.target = ? ORDER BY c.id DESC LIMIT 100
                ) recent ORDER BY id
                """, (rs, row) -> new Comment(rs.getLong("id"), rs.getLong("user_id"), rs.getString("name"),
                rs.getString("image"), rs.getString("body"), rs.getTimestamp("created_at").toLocalDateTime(),
                admin || (viewerId != null && viewerId == rs.getLong("user_id"))), target);
    }

    public long commentsSince(Long userId, LocalDateTime since) {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM community_comments WHERE user_id = ? AND created_at >= ?",
                Long.class, userId, Timestamp.valueOf(since));
        return n == null ? 0 : n;
    }

    public void addComment(Long userId, String target, String body) {
        jdbc.update("INSERT INTO community_comments (user_id, target, body, created_at) VALUES (?, ?, ?, ?)",
                userId, target, body, Timestamp.valueOf(LocalDateTime.now()));
    }

    public int deleteComment(Long id, Long userId, boolean admin) {
        return admin
                ? jdbc.update("DELETE FROM community_comments WHERE id = ?", id)
                : jdbc.update("DELETE FROM community_comments WHERE id = ? AND user_id = ?", id, userId);
    }

    // ------------------------------------------------------------------ bài đăng

    private static final String POST_SELECT = """
            SELECT p.id, p.user_id, p.body, p.image_url, p.created_at, p.updated_at,
                   TRIM(CONCAT(COALESCE(u.last_name, ''), ' ', COALESCE(u.first_name, ''))) name, u.image,
                   a.role, c.id client_id, co.company_name, co.company_image, f.id freelancer_id
            FROM community_posts p
            JOIN users u ON u.id = p.user_id
            LEFT JOIN account a ON a.id = u.account_id
            LEFT JOIN client c ON c.user_id = u.id
            LEFT JOIN company co ON co.client_id = c.id
            LEFT JOIN freelancer f ON f.user_id = u.id
            WHERE p.deleted_at IS NULL
            """;

    /** Bài mới nhất trước; {@code before} là id bài cuối trang trước (null = trang đầu). */
    public List<Post> posts(Long before, Long authorUserId, int limit, Long viewerId, boolean admin) {
        StringBuilder sql = new StringBuilder(POST_SELECT);
        List<Object> args = new ArrayList<>();
        if (before != null) {
            sql.append(" AND p.id < ?");
            args.add(before);
        }
        if (authorUserId != null) {
            sql.append(" AND p.user_id = ?");
            args.add(authorUserId);
        }
        sql.append(" ORDER BY p.id DESC LIMIT ?");
        args.add(limit);
        return jdbc.query(sql.toString(), (rs, row) -> toPost(rs, viewerId, admin), args.toArray());
    }

    public Optional<Post> post(Long id, Long viewerId, boolean admin) {
        return jdbc.query(POST_SELECT + " AND p.id = ?", (rs, row) -> toPost(rs, viewerId, admin), id)
                .stream().findFirst();
    }

    private static Post toPost(ResultSet rs, Long viewerId, boolean admin) throws SQLException {
        long id = rs.getLong("id");
        long userId = rs.getLong("user_id");
        String role = rs.getString("role");
        long clientId = rs.getLong("client_id");
        boolean isClient = !rs.wasNull() && "CLIENT".equals(role);
        long freelancerId = rs.getLong("freelancer_id");
        boolean isFreelancer = !rs.wasNull() && "FREELANCER".equals(role);
        String name = rs.getString("name");
        String avatar = rs.getString("image");
        String authorTarget = null;
        String authorLink = null;
        if (isClient) {
            String company = rs.getString("company_name");
            if (company != null && !company.isBlank()) name = company;
            String logo = rs.getString("company_image");
            if (logo != null && !logo.isBlank()) avatar = logo;
            authorTarget = "company:" + clientId;
            authorLink = "/companies/" + clientId;
        } else if (isFreelancer) {
            authorTarget = "person:" + freelancerId;
            authorLink = "/freelancers/" + freelancerId;
        }
        Timestamp updated = rs.getTimestamp("updated_at");
        return new Post(id, "post:" + id, userId, name, avatar, role, authorTarget, authorLink,
                rs.getString("body"), rs.getString("image_url"), rs.getTimestamp("created_at").toLocalDateTime(),
                updated == null ? null : updated.toLocalDateTime(),
                admin || (viewerId != null && viewerId == userId));
    }

    public long postsSince(Long userId, LocalDateTime since) {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM community_posts WHERE user_id = ? AND created_at >= ?",
                Long.class, userId, Timestamp.valueOf(since));
        return n == null ? 0 : n;
    }

    public long addPost(Long userId, String body, String imageUrl) {
        GeneratedKeyHolder keys = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(
                    "INSERT INTO community_posts (user_id, body, image_url, created_at) VALUES (?, ?, ?, ?)",
                    Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, userId);
            ps.setString(2, body);
            ps.setString(3, imageUrl);
            ps.setTimestamp(4, Timestamp.valueOf(LocalDateTime.now()));
            return ps;
        }, keys);
        return keys.getKey().longValue();
    }

    /** Chỉ tác giả sửa được; trả số dòng đổi. */
    public int updatePost(Long id, Long userId, String body, String imageUrl) {
        return jdbc.update("UPDATE community_posts SET body = ?, image_url = ?, updated_at = ? "
                        + "WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
                body, imageUrl, Timestamp.valueOf(LocalDateTime.now()), id, userId);
    }

    /** Xóa mềm; ADMIN xóa được bài của người khác. Xóa luôn lượt thích/bình luận của bài. */
    public int deletePost(Long id, Long userId, boolean admin) {
        Timestamp now = Timestamp.valueOf(LocalDateTime.now());
        int n = admin
                ? jdbc.update("UPDATE community_posts SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL", now, id)
                : jdbc.update("UPDATE community_posts SET deleted_at = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL",
                now, id, userId);
        if (n > 0) {
            String target = "post:" + id;
            jdbc.update("DELETE FROM community_likes WHERE target = ?", target);
            jdbc.update("DELETE FROM community_comments WHERE target = ?", target);
        }
        return n;
    }
}
