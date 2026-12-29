package com.backend.service;

import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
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

import java.util.List;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CommunityServiceTest {

    @Mock private CommunityRepository repository;
    @Mock private com.backend.repository.GuideRepository guides;
    @Mock private CurrentUserService currentUserService;
    @InjectMocks private CommunityService service;

    private void signIn() {
        User user = new User();
        user.setId(7L);
        when(currentUserService.requireCurrentUser()).thenReturn(new CurrentUser(new Account(), user));
    }

    @Test
    void malformedTargetIsRefused() {
        signIn();
        for (String bad : new String[]{"job:0", "job:1 OR 1=1", "client:1", "", "job:1:2"}) {
            assertThrows(BadRequestException.class, () -> service.like(bad, true), bad);
        }
        verify(repository, never()).like(anyLong(), anyString());
    }

    @Test
    void likingAMissingPostIsRefused() {
        signIn();
        assertThrows(NotFoundException.class, () -> service.like("job:999", true));
        assertThrows(NotFoundException.class, () -> service.like("guide:khong-co", true));
    }

    @Test
    void onlyPublishedGuidesAcceptInteractions() {
        signIn();
        when(guides.isPublished("bai-viet-moi")).thenReturn(true, false);
        service.like("guide:bai-viet-moi", true);
        verify(repository).like(7L, "guide:bai-viet-moi");
        assertThrows(NotFoundException.class, () -> service.addComment("guide:bai-viet-moi", "Test"));
        assertThrows(NotFoundException.class, () -> service.comments("guide:bai-viet-moi"));
    }

    @Test
    void likeIsStoredForTheCaller() {
        signIn();
        when(repository.exists("job", 3L)).thenReturn(true);
        service.like("job:3", true);
        verify(repository).like(7L, "job:3");
    }

    @Test
    void commentIsLimited() {
        signIn();
        assertThrows(BadRequestException.class, () -> service.addComment("job:3", "  "));
        assertThrows(BadRequestException.class, () -> service.addComment("job:3", "a".repeat(501)));
        when(repository.exists("job", 3L)).thenReturn(true);
        when(repository.commentsSince(eq(7L), any())).thenReturn(5L);
        assertThrows(BadRequestException.class, () -> service.addComment("job:3", "Xin chào"));
    }

    @Test
    void anotherPersonsCommentCannotBeDeleted() {
        signIn();
        assertThrows(UnauthorizedException.class, () -> service.deleteComment(9L));
    }

    @Test
    void summarySizeIsLimited() {
        List<String> many = IntStream.rangeClosed(1, CommunityService.MAX_TARGETS + 1).mapToObj(i -> "job:" + i).toList();
        assertThrows(BadRequestException.class, () -> service.summary(many));
    }
}
