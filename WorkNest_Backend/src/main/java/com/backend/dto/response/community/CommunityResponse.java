package com.backend.dto.response.community;

import java.time.LocalDateTime;
import java.util.List;

/** Tương tác bảng tin. */
public final class CommunityResponse {

    private CommunityResponse() {
    }

    public record Stat(String target, long likes, long comments, boolean liked) {
    }

    public record Summary(List<Stat> stats, List<String> follows) {
    }

    /** Chỉ tên và ảnh công khai, không email. */
    public record Comment(Long id, Long userId, String name, String avatar, String body, LocalDateTime createdAt,
                          boolean canDelete) {
    }

    /**
     * Bài đăng của client/freelancer. {@code target} ("post:<id>") dùng cho thích/bình luận;
     * {@code authorTarget} ("company:<clientId>" | "person:<freelancerId>") dùng cho theo dõi.
     */
    public record Post(Long id, String target, Long authorUserId, String authorName, String authorAvatar,
                       String authorRole, String authorTarget, String authorLink, String body, String imageUrl,
                       LocalDateTime createdAt, LocalDateTime updatedAt, boolean canEdit) {
    }

    /** Một trang bài đăng, mới nhất trước. {@code nextBefore} null khi hết. */
    public record PostPage(List<Post> items, Long nextBefore) {
    }

    /** Body tạo/sửa bài. {@code imageUrl} tùy chọn (http/https). */
    public record PostRequest(String body, String imageUrl) {
    }
}
