package com.backend.service.impl.project;

import com.backend.dto.request.job.ClientReviewDTORequest;
import com.backend.dto.request.job.FreelancerReviewDTORequest;
import com.backend.dto.response.project.WorkProjectReviewResponse;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.client.ClientReview;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.job.FreelancerJob;
import com.backend.entity.child.project.WorkProject;
import com.backend.enums.RoleUser;
import com.backend.enums.WorkProjectStatus;
import com.backend.exception.BadRequestException;
import com.backend.exception.UnauthorizedException;
import com.backend.repository.WorkProjectRepository;
import com.backend.service.CurrentUserService;
import com.backend.service.CurrentUserService.CurrentUser;
import com.backend.service.intf.job.FreelancerJobService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Đánh giá theo dự án: chỉ mở khi COMPLETED; client đánh giá freelancer, freelancer đánh giá client. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WorkProjectReviewServiceTest {

    @Mock WorkProjectRepository projectRepository;
    @Mock CurrentUserService currentUserService;
    @Mock FreelancerJobService freelancerJobService;
    @InjectMocks WorkProjectReviewService service;

    WorkProject project;
    FreelancerJob application;

    @BeforeEach
    void setUp() {
        User clientUser = new User();
        clientUser.setId(10L);
        Client client = new Client();
        client.setId(3L);
        client.setUser(clientUser);
        User freelancerUser = new User();
        freelancerUser.setId(20L);
        Freelancer freelancer = new Freelancer();
        freelancer.setId(4L);
        freelancer.setUser(freelancerUser);

        application = new FreelancerJob();
        application.setId(55L);
        project = new WorkProject();
        project.setId(1L);
        project.setClient(client);
        project.setFreelancer(freelancer);
        project.setFreelancerJob(application);
        project.setStatus(WorkProjectStatus.COMPLETED);
        when(projectRepository.findDetailById(1L)).thenReturn(Optional.of(project));
    }

    private void signIn(RoleUser role, long userId) {
        Account account = new Account();
        account.setRole(role);
        User user = new User();
        user.setId(userId);
        CurrentUser me = new CurrentUser(account, user);
        when(currentUserService.requireCurrentUser()).thenReturn(me);
        when(currentUserService.isAdmin(me)).thenReturn(role == RoleUser.ADMIN);
    }

    @Test
    void clientReviewsFreelancerOfCompletedProject() {
        signIn(RoleUser.CLIENT, 10L);
        assertTrue(service.get(1L).canReview());

        service.review(1L, new WorkProjectReviewResponse.Request(4.5f, " Tốt "));
        ArgumentCaptor<ClientReviewDTORequest> req = ArgumentCaptor.forClass(ClientReviewDTORequest.class);
        verify(freelancerJobService).freelancerReview(eq(55L), req.capture());
        assertEquals(4.5f, req.getValue().getRating());
        assertEquals("Tốt", req.getValue().getNote());
        verify(freelancerJobService, never()).clientReview(anyLong(), any());
    }

    @Test
    void freelancerReviewsClient() {
        signIn(RoleUser.FREELANCER, 20L);
        service.review(1L, new WorkProjectReviewResponse.Request(5f, null));
        verify(freelancerJobService).clientReview(eq(55L), any(FreelancerReviewDTORequest.class));
        verify(freelancerJobService, never()).freelancerReview(anyLong(), any());
    }

    @Test
    void unfinishedProjectCannotBeReviewed() {
        signIn(RoleUser.CLIENT, 10L);
        for (WorkProjectStatus s : new WorkProjectStatus[]{WorkProjectStatus.IN_PROGRESS,
                WorkProjectStatus.PENDING_ACCEPTANCE, WorkProjectStatus.CANCELLED}) {
            project.setStatus(s);
            assertFalse(service.get(1L).canReview());
            assertThrows(BadRequestException.class,
                    () -> service.review(1L, new WorkProjectReviewResponse.Request(5f, "x")), s.name());
        }
        verifyNoInteractions(freelancerJobService);
    }

    @Test
    void outsiderCannotReviewOrView() {
        signIn(RoleUser.FREELANCER, 99L);
        assertThrows(UnauthorizedException.class, () -> service.get(1L));
        assertThrows(UnauthorizedException.class,
                () -> service.review(1L, new WorkProjectReviewResponse.Request(5f, "x")));
    }

    @Test
    void existingReviewIsReportedAndClosesClientSide() {
        ClientReview review = new ClientReview(4f, "Ổn");
        review.setId(8L);
        application.setClientReview(review);

        signIn(RoleUser.CLIENT, 10L);
        WorkProjectReviewResponse res = service.get(1L);
        assertFalse(res.canReview());
        assertEquals(8L, res.byClient().id());
        assertNull(res.byFreelancer());

        signIn(RoleUser.FREELANCER, 20L);
        assertTrue(service.get(1L).canReview());
    }
}
