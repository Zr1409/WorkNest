package com.backend.service;

import com.backend.dto.response.community.CommunityResponse.Post;
import com.backend.dto.response.community.CommunityResponse.PostPage;
import com.backend.dto.response.community.CommunityResponse.PostRequest;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.enums.RoleUser;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.exception.UnauthorizedException;
import com.backend.repository.CommunityRepository;
import com.backend.service.CurrentUserService.CurrentUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.stream.LongStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Bài đăng bảng tin: ai được đăng, giới hạn nội dung, chỉ tác giả sửa, tác giả/ADMIN xóa. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CommunityPostServiceTest {

    @Mock private CommunityRepository repository;
    @Mock private CurrentUserService currentUserService;
    @InjectMocks private CommunityService service;

    private CurrentUser signIn(RoleUser role, long userId) {
        Account account = new Account();
        account.setRole(role);
        User user = new User();
        user.setId(userId);
        CurrentUser me = new CurrentUser(account, user);
        when(currentUserService.requireCurrentUser()).thenReturn(me);
        when(currentUserService.isAdmin(me)).thenReturn(role == RoleUser.ADMIN);
        return me;
    }

    private static Post post(long id, long userId) {
        return new Post(id, "post:" + id, userId, "A", null, "FREELANCER", "person:1", "/freelancers/1",
                "Nội dung", null, LocalDateTime.now(), null, true);
    }

    @Test
    void clientAndFreelancerCanPost() {
        for (RoleUser role : new RoleUser[]{RoleUser.CLIENT, RoleUser.FREELANCER}) {
            signIn(role, 7L);
            when(repository.addPost(7L, "Xin chào cộng đồng", "https://img.example/a.png")).thenReturn(11L);
            when(repository.post(11L, 7L, false)).thenReturn(Optional.of(post(11L, 7L)));

            Post created = service.createPost(new PostRequest("  Xin chào cộng đồng  ", "https://img.example/a.png"));
            assertEquals("post:11", created.target());
        }
        verify(repository, times(2)).addPost(7L, "Xin chào cộng đồng", "https://img.example/a.png");
    }

    @Test
    void adminCannotPost() {
        signIn(RoleUser.ADMIN, 1L);
        assertThrows(UnauthorizedException.class, () -> service.createPost(new PostRequest("x", null)));
        verify(repository, never()).addPost(anyLong(), anyString(), any());
    }

    @Test
    void bodyAndImageAreValidated() {
        signIn(RoleUser.FREELANCER, 7L);
        assertThrows(BadRequestException.class, () -> service.createPost(new PostRequest("   ", null)));
        assertThrows(BadRequestException.class, () -> service.createPost(new PostRequest("a".repeat(3001), null)));
        assertThrows(BadRequestException.class, () -> service.createPost(new PostRequest("ok", "javascript:alert(1)")));
        assertThrows(BadRequestException.class, () -> service.createPost(new PostRequest("ok", "https://x/a b.png")));
        assertThrows(BadRequestException.class, () -> service.createPost(new PostRequest("ok", "https://" + "a".repeat(1000))));
        verify(repository, never()).addPost(anyLong(), anyString(), any());
    }

    @Test
    void postingTooFastIsRefused() {
        signIn(RoleUser.CLIENT, 7L);
        when(repository.postsSince(eq(7L), any())).thenReturn((long) CommunityService.MAX_POSTS_PER_10_MINUTES);
        assertThrows(BadRequestException.class, () -> service.createPost(new PostRequest("ok", null)));
    }

    @Test
    void onlyAuthorCanEdit() {
        signIn(RoleUser.FREELANCER, 7L);
        when(repository.updatePost(5L, 7L, "sửa", null)).thenReturn(0);
        when(repository.post(5L, 7L, false)).thenReturn(Optional.of(post(5L, 9L))); // bài của người khác
        assertThrows(UnauthorizedException.class, () -> service.updatePost(5L, new PostRequest("sửa", null)));

        when(repository.post(6L, 7L, false)).thenReturn(Optional.empty());
        assertThrows(NotFoundException.class, () -> service.updatePost(6L, new PostRequest("sửa", null)));
    }

    @Test
    void authorOrAdminCanDelete() {
        signIn(RoleUser.FREELANCER, 7L);
        when(repository.deletePost(5L, 7L, false)).thenReturn(0);
        when(repository.post(5L, null, false)).thenReturn(Optional.of(post(5L, 9L)));
        assertThrows(UnauthorizedException.class, () -> service.deletePost(5L));

        signIn(RoleUser.ADMIN, 1L);
        when(repository.deletePost(5L, 1L, true)).thenReturn(1);
        assertDoesNotThrow(() -> service.deletePost(5L));
    }

    @Test
    void postsCanBeLikedAndCommented() {
        signIn(RoleUser.CLIENT, 7L);
        when(repository.exists("post", 5L)).thenReturn(true);
        service.like("post:5", true);
        verify(repository).like(7L, "post:5");
        assertThrows(NotFoundException.class, () -> service.like("post:6", true));
    }

    @Test
    void pagingReturnsCursorOnlyWhenMoreRemain() {
        List<Post> rows = LongStream.rangeClosed(1, 3).map(i -> 10 - i).mapToObj(id -> post(id, 7L)).toList();
        when(repository.posts(isNull(), isNull(), eq(3), isNull(), eq(false))).thenReturn(rows);
        PostPage page = service.posts(null, null, 2);
        assertEquals(2, page.items().size());
        assertEquals(8L, page.nextBefore());

        when(repository.posts(eq(8L), isNull(), eq(3), isNull(), eq(false))).thenReturn(List.of(post(7L, 7L)));
        PostPage last = service.posts(8L, null, 2);
        assertEquals(1, last.items().size());
        assertNull(last.nextBefore());
    }
}
