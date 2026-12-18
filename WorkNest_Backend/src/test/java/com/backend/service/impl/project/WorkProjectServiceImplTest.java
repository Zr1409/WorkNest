package com.backend.service.impl.project;

import com.backend.dto.request.project.WorkProjectDTORequest.*;
import com.backend.dto.response.project.WorkProjectDTOResponse.*;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.job.FreelancerJob;
import com.backend.entity.child.job.Job;
import com.backend.entity.child.project.WorkProject;
import com.backend.entity.child.project.WorkProjectMilestone;
import com.backend.entity.child.project.WorkProjectPause;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusFreelancerJob;
import com.backend.enums.WorkProjectStatus;
import com.backend.exception.BadRequestException;
import com.backend.exception.UnauthorizedException;
import com.backend.repository.ClientRepository;
import com.backend.repository.FreelancerJobRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.repository.UserRepository;
import com.backend.repository.WorkProjectRepository;
import com.backend.repository.WorkProjectStatusHistoryRepository;
import com.backend.repository.WorkProjectPauseRepository;
import com.backend.repository.WorkProjectExtensionRepository;
import com.backend.repository.WorkProjectMemberRepository;
import com.backend.repository.WorkProjectMilestoneRepository;
import com.backend.repository.WorkProjectTaskRepository;
import com.backend.repository.WorkProjectDeliverableRepository;
import com.backend.service.CurrentUserService;
import com.backend.service.CurrentUserService.CurrentUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

/** Kiểm tra luật nghiệp vụ dự án thực tế với repository giả lập (không cần DB). */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WorkProjectServiceImplTest {

    @Mock WorkProjectRepository projectRepository;
    @Mock WorkProjectStatusHistoryRepository historyRepository;
    @Mock WorkProjectPauseRepository pauseRepository;
    @Mock WorkProjectExtensionRepository extensionRepository;
    @Mock WorkProjectMemberRepository memberRepository;
    @Mock WorkProjectMilestoneRepository milestoneRepository;
    @Mock WorkProjectTaskRepository taskRepository;
    @Mock WorkProjectDeliverableRepository deliverableRepository;
    @Mock FreelancerJobRepository freelancerJobRepository;
    @Mock ClientRepository clientRepository;
    @Mock FreelancerRepository freelancerRepository;
    @Mock UserRepository userRepository;
    @Mock CurrentUserService currentUserService;

    @InjectMocks WorkProjectServiceImpl service;

    private static final LocalDateTime T0 = LocalDateTime.of(2026, 11, 1, 9, 0);

    private User clientUser, freelancerUser, strangerUser;
    private CurrentUser clientAcc, freelancerAcc, strangerAcc;
    private Client client;
    private Freelancer freelancer;
    private Job job;

    @BeforeEach
    void setUp() {
        clientUser = user(1L);
        freelancerUser = user(2L);
        strangerUser = user(3L);
        clientAcc = account(10L, RoleUser.CLIENT, clientUser);
        freelancerAcc = account(20L, RoleUser.FREELANCER, freelancerUser);
        strangerAcc = account(30L, RoleUser.CLIENT, strangerUser);

        client = new Client();
        client.setId(100L);
        client.setUser(clientUser);
        freelancer = new Freelancer();
        freelancer.setId(200L);
        freelancer.setUser(freelancerUser);
        job = new Job();
        job.setId(300L);
        job.setTitle("Thiết kế website");
        job.setClient(client);

        when(clientRepository.findByUserId(1L)).thenReturn(Optional.of(client));
        when(currentUserService.isAdmin(any())).thenReturn(false);
        when(projectRepository.saveAndFlush(any())).thenAnswer(inv -> {
            WorkProject p = inv.getArgument(0);
            p.setId(500L);
            return p;
        });
        // toDetail() đọc danh sách con
        when(milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(anyLong())).thenReturn(List.of());
        when(taskRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(anyLong())).thenReturn(List.of());
        when(deliverableRepository.findByWorkProject_IdOrderBySubmittedAtDesc(anyLong())).thenReturn(List.of());
        when(extensionRepository.findByWorkProject_IdOrderByRequestedAtDesc(anyLong())).thenReturn(List.of());
        when(historyRepository.findByWorkProject_IdOrderByChangedAtAsc(anyLong())).thenReturn(List.of());
        at(T0);
    }

    private void at(LocalDateTime t) {
        service.setClock(Clock.fixed(t.atZone(ZoneId.systemDefault()).toInstant(), ZoneId.systemDefault()));
    }

    private static User user(Long id) {
        User u = new User();
        u.setId(id);
        u.setFirstName("U" + id);
        return u;
    }

    /** Như dữ liệu thật: account.user_id để trống, người dùng lấy qua users.account_id. */
    private static CurrentUser account(Long id, RoleUser role, User u) {
        Account a = new Account();
        a.setId(id);
        a.setRole(role);
        return new CurrentUser(a, u);
    }

    private FreelancerJob application(StatusFreelancerJob status) {
        FreelancerJob fj = new FreelancerJob();
        fj.setId(400L);
        fj.setJob(job);
        fj.setFreelancer(freelancer);
        fj.setStatus(status);
        when(freelancerJobRepository.findById(400L)).thenReturn(Optional.of(fj));
        return fj;
    }

    private CreateRequest createReq() {
        return new CreateRequest(400L, null, null, null, null, null, null, null, null, null,
                new BigDecimal("15000000"), null, T0.plusDays(10));
    }

    private WorkProject existing(WorkProjectStatus status) {
        WorkProject p = new WorkProject();
        p.setId(500L);
        p.setCode("WN-2026-000500");
        p.setTitle("Thiết kế website");
        p.setJob(job);
        p.setClient(client);
        p.setFreelancer(freelancer);
        p.setStatus(status);
        p.setPlannedEndDate(T0.plusDays(10));
        when(projectRepository.findDetailById(500L)).thenReturn(Optional.of(p));
        return p;
    }

    // ------------------------------------------------------------------ tạo dự án

    @Test
    void clientCreatesProjectFromApprovedApplication() {
        application(StatusFreelancerJob.Approved);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);

        WorkProjectDetailResponse res = service.create(createReq());

        assertEquals(WorkProjectStatus.NOT_STARTED, res.summary().status());
        assertEquals("WN-2026-000500", res.summary().code());
        assertEquals("Thiết kế website", res.summary().title(), "Mặc định lấy tiêu đề công việc");
        verify(memberRepository, times(2)).save(any()); // chủ dự án + freelancer
        verify(historyRepository).save(any());
    }

    @Test
    void cannotCreateFromNonApprovedApplication() {
        application(StatusFreelancerJob.Applied);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(BadRequestException.class, () -> service.create(createReq()));
    }

    @Test
    void otherClientCannotCreateFromSomeoneElsesJob() {
        application(StatusFreelancerJob.Approved);
        Client other = new Client();
        other.setId(999L);
        other.setUser(strangerUser);
        when(clientRepository.findByUserId(3L)).thenReturn(Optional.of(other));
        when(currentUserService.requireCurrentUser()).thenReturn(strangerAcc);
        assertThrows(UnauthorizedException.class, () -> service.create(createReq()));
    }

    @Test
    void cannotCreateTwiceForSameApplication() {
        application(StatusFreelancerJob.Approved);
        when(projectRepository.existsByFreelancerJob_Id(400L)).thenReturn(true);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(BadRequestException.class, () -> service.create(createReq()));
    }

    // ------------------------------------------------------------------ vòng đời

    @Test
    void pauseThenResumeShiftsDeadlineByPauseLength() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        p.setStartDate(T0);
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);

        at(T0.plusDays(2));
        service.pause(500L, new ReasonRequest("Chờ tài liệu"));
        assertEquals(WorkProjectStatus.PAUSED, p.getStatus());

        WorkProjectPause openPause = new WorkProjectPause();
        openPause.setPausedAt(T0.plusDays(2));
        when(pauseRepository.findFirstByWorkProject_IdAndResumedAtIsNullOrderByPausedAtDesc(500L))
                .thenReturn(Optional.of(openPause));

        at(T0.plusDays(5));
        service.resume(500L);

        assertEquals(WorkProjectStatus.IN_PROGRESS, p.getStatus());
        assertEquals(T0.plusDays(13), p.getPlannedEndDate(), "Hạn chót lùi đúng 3 ngày tạm dừng");
        assertEquals(Duration.ofDays(3).getSeconds(), p.getTotalPausedSeconds());
        assertNull(p.getPausedAt());
        assertEquals(T0.plusDays(5), openPause.getResumedAt());
        assertEquals(Duration.ofDays(2), p.elapsedWorkingDuration(T0.plusDays(5)), "Không tính thời gian tạm dừng");
    }

    @Test
    void cannotCompleteWithoutAcceptanceStep() {
        existing(WorkProjectStatus.IN_PROGRESS);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(BadRequestException.class, () -> service.accept(500L, null));
    }

    @Test
    void cannotCompleteWhileMilestonesNotApproved() {
        existing(WorkProjectStatus.PENDING_ACCEPTANCE);
        when(milestoneRepository.countByWorkProject_IdAndStatusNot(500L, WorkProjectMilestone.Status.APPROVED)).thenReturn(1L);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(BadRequestException.class, () -> service.accept(500L, null));
    }

    @Test
    void clientAcceptsAndProjectCompletes() {
        WorkProject p = existing(WorkProjectStatus.PENDING_ACCEPTANCE);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        at(T0.plusDays(9));
        service.accept(500L, null);
        assertEquals(WorkProjectStatus.COMPLETED, p.getStatus());
        assertEquals(100, p.getProgressPercent());
        assertEquals(T0.plusDays(9), p.getActualEndDate());
    }

    @Test
    void freelancerCannotAcceptOwnWork() {
        existing(WorkProjectStatus.PENDING_ACCEPTANCE);
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        assertThrows(UnauthorizedException.class, () -> service.accept(500L, null));
    }

    @Test
    void strangerCannotViewProject() {
        existing(WorkProjectStatus.IN_PROGRESS);
        when(currentUserService.requireCurrentUser()).thenReturn(strangerAcc);
        assertThrows(UnauthorizedException.class, () -> service.getDetail(500L));
    }

    @Test
    void cancelRequiresReason() {
        existing(WorkProjectStatus.IN_PROGRESS);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(BadRequestException.class, () -> service.cancel(500L, new ReasonRequest(" ")));
    }

    @Test
    void clientExtensionAppliesImmediately() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        service.requestExtension(500L, new ExtensionRequest(T0.plusDays(15), "Thêm tính năng"));
        assertEquals(T0.plusDays(15), p.getPlannedEndDate());
        assertEquals(1, p.getExtensionCount());
    }

    @Test
    void freelancerExtensionWaitsForClient() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        service.requestExtension(500L, new ExtensionRequest(T0.plusDays(15), "Cần thêm thời gian"));
        assertEquals(T0.plusDays(10), p.getPlannedEndDate(), "Chưa đổi hạn khi chưa được duyệt");
        assertEquals(0, p.getExtensionCount());
    }
}
