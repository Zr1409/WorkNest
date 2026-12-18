package com.backend.service;

import com.backend.dto.response.community.CommunityResponse.Comment;
import com.backend.dto.response.community.CommunityResponse.Post;
import com.backend.dto.response.community.CommunityResponse.PostPage;
import com.backend.dto.response.community.CommunityResponse.PostRequest;
import com.backend.enums.RoleUser;
import com.backend.dto.response.community.CommunityResponse.Stat;
import com.backend.dto.response.community.CommunityResponse.Summary;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.CommunityRepository;
import com.backend.service.CurrentUserService.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Bài đăng, thích, theo dõi, bình luận trên bảng tin. Người thực hiện luôn lấy từ token. */
@Service
@RequiredArgsConstructor
public class CommunityService {

    static final int MAX_TARGETS = 100;
    static final int MAX_BODY = 500;
    static final int MAX_COMMENTS_PER_MINUTE = 5;
    static final int MAX_POST_BODY = 3000;
    static final int MAX_IMAGE_URL = 1000;
    static final int MAX_POSTS_PER_10_MINUTES = 5;
    static final int MAX_PAGE = 50;
    // Cẩm nang nằm trong mã frontend (config/guides.ts) nên liệt kê slug tại đây
    private static final Set<String> GUIDES = Set.of("gui-ho-so-ung-tuyen", "mo-ta-du-an", "nghiem-thu-theo-moc");
    private static final Pattern POST = Pattern.compile("(job|profile|post):([1-9][0-9]{0,17})|guide:([a-z0-9-]{1,60})");
    private static final Pattern AUTHOR = Pattern.compile("(company|person):([1-9][0-9]{0,17})|worknest");

    private final CommunityRepository repository;
    private final CurrentUserService currentUserService;

    public Summary summary(List<String> requested) {
        List<String> targets = requested == null ? List.of() : requested.stream().distinct().toList();
        if (targets.size() > MAX_TARGETS || targets.stream().anyMatch(target -> !POST.matcher(target).matches())) {
            throw new BadRequestException("community.badTarget");
        }
        CurrentUser me = signedIn();
        Long userId = userIdOf(me);
        Map<String, Long> likes = repository.likeCounts(targets);
        Map<String, Long> comments = repository.commentCounts(targets);
        Set<String> mine = userId == null ? Set.of() : repository.liked(userId, targets);
        return new Summary(
                targets.stream().map(target -> new Stat(target, likes.getOrDefault(target, 0L),
                        comments.getOrDefault(target, 0L), mine.contains(target))).toList(),
                userId == null ? List.of() : repository.follows(userId));
    }

    @Transactional
    public void like(String target, boolean on) {
        Long userId = requireUserId();
        if (on) {
            requirePost(target);
            repository.like(userId, target);
        } else {
            repository.unlike(userId, target);
        }
    }

    @Transactional
    public void follow(String target, boolean on) {
        Long userId = requireUserId();
        if (on) {
            Matcher m = AUTHOR.matcher(target == null ? "" : target);
            if (!m.matches()) throw new BadRequestException("community.badTarget");
            if (m.group(1) != null && !repository.exists(m.group(1), Long.valueOf(m.group(2)))) {
                throw new NotFoundException("community.notFound");
            }
            repository.follow(userId, target);
        } else {
            repository.unfollow(userId, target);
        }
    }

    public List<Comment> comments(String target) {
        if (target == null || !POST.matcher(target).matches()) throw new BadRequestException("community.badTarget");
        CurrentUser me = signedIn();
        return repository.comments(target, userIdOf(me), me != null && currentUserService.isAdmin(me));
    }

    @Transactional
    public List<Comment> addComment(String target, String text) {
        Long userId = requireUserId();
        String body = text == null ? "" : text.strip();
        if (body.isEmpty() || body.length() > MAX_BODY) throw new BadRequestException("community.badComment");
        requirePost(target);
        if (repository.commentsSince(userId, LocalDateTime.now().minusMinutes(1)) >= MAX_COMMENTS_PER_MINUTE) {
            throw new BadRequestException("community.tooFast");
        }
        repository.addComment(userId, target, body);
        return comments(target);
    }

    @Transactional
    public void deleteComment(Long id) {
        CurrentUser me = currentUserService.requireCurrentUser();
        boolean admin = currentUserService.isAdmin(me);
        if (repository.deleteComment(id, userIdOf(me), admin) == 0) throw CurrentUserService.forbidden("auth.forbidden");
    }

    private void requirePost(String target) {
        Matcher m = POST.matcher(target == null ? "" : target);
        if (!m.matches()) throw new BadRequestException("community.badTarget");
        boolean found = m.group(1) != null
                ? repository.exists(m.group(1), Long.valueOf(m.group(2)))
                : GUIDES.contains(m.group(3));
        if (!found) throw new NotFoundException("community.notFound");
    }

    private Long requireUserId() {
        Long id = userIdOf(currentUserService.requireCurrentUser());
        if (id == null) throw CurrentUserService.forbidden("auth.forbidden");
        return id;
    }

    /** API đọc là công khai: không có token thì là khách. */
    private CurrentUser signedIn() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getPrincipal() instanceof Jwt ? currentUserService.requireCurrentUser() : null;
    }

    private static Long userIdOf(CurrentUser me) {
        return me == null || me.user() == null ? null : me.user().getId();
    }

    // ------------------------------------------------------------------ bài đăng

    /** Công khai. Mới nhất trước, phân trang theo {@code before} (id bài cuối trang trước). */
    public PostPage posts(Long before, Long authorUserId, Integer size) {
        int limit = size == null ? 20 : Math.max(1, Math.min(size, MAX_PAGE));
        CurrentUser me = signedIn();
        boolean admin = me != null && currentUserService.isAdmin(me);
        List<Post> rows = repository.posts(before, authorUserId, limit + 1, userIdOf(me), admin);
        boolean more = rows.size() > limit;
        List<Post> items = more ? rows.subList(0, limit) : rows;
        return new PostPage(List.copyOf(items), more ? items.get(items.size() - 1).id() : null);
    }

    public Post post(Long id) {
        CurrentUser me = signedIn();
        return repository.post(id, userIdOf(me), me != null && currentUserService.isAdmin(me))
                .orElseThrow(() -> new NotFoundException("community.notFound"));
    }

    /** Chỉ CLIENT và FREELANCER đăng bài; tối đa {@value #MAX_POSTS_PER_10_MINUTES} bài / 10 phút. */
    @Transactional
    public Post createPost(PostRequest request) {
        CurrentUser me = currentUserService.requireCurrentUser();
        if (me.getRole() != RoleUser.CLIENT && me.getRole() != RoleUser.FREELANCER) {
            throw CurrentUserService.forbidden("community.postRole");
        }
        Long userId = userIdOf(me);
        if (userId == null) throw CurrentUserService.forbidden("auth.forbidden");
        String body = cleanBody(request);
        String image = cleanImage(request);
        if (repository.postsSince(userId, LocalDateTime.now().minusMinutes(10)) >= MAX_POSTS_PER_10_MINUTES) {
            throw new BadRequestException("community.postTooFast");
        }
        long id = repository.addPost(userId, body, image);
        return repository.post(id, userId, false).orElseThrow();
    }

    /** Chỉ tác giả sửa bài của mình. */
    @Transactional
    public Post updatePost(Long id, PostRequest request) {
        Long userId = requireUserId();
        String body = cleanBody(request);
        String image = cleanImage(request);
        if (repository.updatePost(id, userId, body, image) == 0) {
            if (repository.post(id, userId, false).isEmpty()) throw new NotFoundException("community.notFound");
            throw CurrentUserService.forbidden("auth.forbidden");
        }
        return repository.post(id, userId, false).orElseThrow();
    }

    /** Tác giả hoặc ADMIN xóa (xóa mềm). */
    @Transactional
    public void deletePost(Long id) {
        CurrentUser me = currentUserService.requireCurrentUser();
        boolean admin = currentUserService.isAdmin(me);
        if (repository.deletePost(id, userIdOf(me), admin) == 0) {
            if (repository.post(id, null, false).isEmpty()) throw new NotFoundException("community.notFound");
            throw CurrentUserService.forbidden("auth.forbidden");
        }
    }

    private static String cleanBody(PostRequest request) {
        String body = request == null || request.body() == null ? "" : request.body().strip();
        if (body.isEmpty() || body.length() > MAX_POST_BODY) throw new BadRequestException("community.badPost");
        return body;
    }

    private static String cleanImage(PostRequest request) {
        String url = request == null || request.imageUrl() == null ? "" : request.imageUrl().strip();
        if (url.isEmpty()) return null;
        String lower = url.toLowerCase(java.util.Locale.ROOT);
        if (url.length() > MAX_IMAGE_URL || !(lower.startsWith("https://") || lower.startsWith("http://"))
                || url.chars().anyMatch(c -> c <= ' ' || c == '"' || c == '<' || c == '>')) {
            throw new BadRequestException("community.badImage");
        }
        return url;
    }
}
