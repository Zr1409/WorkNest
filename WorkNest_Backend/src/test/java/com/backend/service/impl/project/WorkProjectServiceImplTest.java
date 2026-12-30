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
import com.backend.entity.child.project.WorkProjectDeliverable;
import com.backend.entity.child.project.WorkProjectTask;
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
import com.backend.service.impl.job.JobPlanWriter;
import com.backend.dto.request.job.JobPlanDTORequest.Milestone;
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
    @Mock JobPlanWriter jobPlanWriter;
    @Mock WorkProjectStatusHistoryRepository historyRepository;
    @Mock WorkProjectPauseRepository pauseRepository;
    @Mock WorkProjectExtensionRepository extensionRepository;
    @Mock WorkProjectMemberRepository memberRepository;
    @Mock WorkProjectMilestoneRepository milestoneRepository;
    @Mock WorkProjectTaskRepository taskRepository;
    @Mock WorkProjectDeliverableRepository deliverableRepository;
    @Mock DeliveryFiles deliveryFiles;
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
        job.setFromPrice(new BigDecimal("5000000"));
        job.setToPrice(new BigDecimal("20000000"));
        when(jobPlanWriter.milestonesOf(300L)).thenReturn(List.of(new Milestone("A", null, 100, new BigDecimal("15000000"), 1)));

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
        when(freelancerJobRepository.findForProjectCreation(400L)).thenReturn(Optional.of(fj));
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
        when(projectRepository.findForMilestoneUpdate(500L)).thenReturn(Optional.of(p));
        return p;
    }

    @Test
    void deliveryDownloadsRequireProjectAccessAndMatchingDelivery() {
        existing(WorkProjectStatus.IN_PROGRESS);
        var key = java.util.UUID.randomUUID();
        when(currentUserService.requireCurrentUser()).thenReturn(strangerAcc);
        assertThrows(UnauthorizedException.class, () -> service.downloadDeliverable(500L, 9L, key));
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        var wrongProject = new WorkProject();
        wrongProject.setId(501L);
        var item = new WorkProjectDeliverable();
        item.setWorkProject(wrongProject);
        when(deliverableRepository.findById(9L)).thenReturn(Optional.of(item));
        assertThrows(com.backend.exception.NotFoundException.class, () -> service.downloadDeliverable(500L, 9L, key));
        verifyNoInteractions(deliveryFiles);
    }

    // ------------------------------------------------------------------ tạo dự án

    @Test
    void onlyFreelancerCanFinishExecutionAndOnlyClientReviewCanCompleteMilestone() {
        var project = existing(WorkProjectStatus.IN_PROGRESS);
        var milestone = new WorkProjectMilestone();
        milestone.setTitle("Kiểm thử");
        milestone.setWorkProject(project);
        var work = MilestoneStep.EXECUTION.create(milestone);
        var review = MilestoneStep.REVIEW.create(milestone);
        when(taskRepository.findById(1L)).thenReturn(Optional.of(work));
        when(taskRepository.findById(2L)).thenReturn(Optional.of(review));
        var start = new TaskStatusRequest(WorkProjectTask.Status.IN_PROGRESS);
        var done = new TaskStatusRequest(WorkProjectTask.Status.DONE);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(UnauthorizedException.class, () -> service.updateTaskStatus(500L, 1L, start));
        assertThrows(BadRequestException.class, () -> service.updateTaskStatus(500L, 2L, done));
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        assertThrows(UnauthorizedException.class, () -> service.updateTaskStatus(500L, 2L, done));
        assertThrows(BadRequestException.class, () -> service.updateTaskStatus(500L, 1L,
                new TaskStatusRequest(WorkProjectTask.Status.IN_REVIEW)));
        assertThrows(BadRequestException.class, () -> service.updateTaskStatus(500L, 1L,
                new TaskStatusRequest(WorkProjectTask.Status.TODO)));
        service.updateTaskStatus(500L, 1L, start);
        assertEquals(WorkProjectMilestone.Status.IN_PROGRESS, milestone.getStatus());
        assertEquals(WorkProjectTask.Status.IN_PROGRESS, work.getStatus());
        assertEquals(WorkProjectTask.Status.TODO, review.getStatus());
        service.updateTaskStatus(500L, 1L, done);
        assertEquals(WorkProjectTask.Status.DONE, work.getStatus());
        assertEquals(WorkProjectMilestone.Status.IN_PROGRESS, milestone.getStatus());
        milestone.setStatus(WorkProjectMilestone.Status.SUBMITTED);
        assertThrows(BadRequestException.class, () -> service.updateTaskStatus(500L, 1L, start));
    }

    @Test
    void cannotSubmitUnstartedMilestoneOrOmitMilestoneToBypassGate() {
        var project = existing(WorkProjectStatus.IN_PROGRESS);
        var m = new WorkProjectMilestone();
        m.setId(42L);
        m.setWorkProject(project);
        m.setTitle("Bản nháp");
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        when(milestoneRepository.findById(42L)).thenReturn(Optional.of(m));
        when(milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(500L)).thenReturn(List.of(m));
        var work = MilestoneStep.EXECUTION.create(m);
        when(taskRepository.findByWorkProject_IdAndMilestone_Id(500L, 42L)).thenReturn(List.of(work));
        var submit = new DeliverableRequest("Bản nháp", null, null, 42L);
        assertThrows(BadRequestException.class, () -> service.submitDeliverable(500L, submit));
        m.setStatus(WorkProjectMilestone.Status.IN_PROGRESS);
        assertThrows(BadRequestException.class, () -> service.submitDeliverable(500L, submit));
        assertThrows(BadRequestException.class, () -> service.submitDeliverable(500L,
                new DeliverableRequest("Thiếu mốc", null, null, null)));
        verify(deliverableRepository, never()).save(any());
    }

    @Test
    void reviewRequiresClientAndCannotBeRepeatedOrOverwritten() {
        var project = existing(WorkProjectStatus.IN_PROGRESS);
        var m = new WorkProjectMilestone();
        m.setWorkProject(project);
        m.setTitle("Bản nháp");
        m.setId(42L);
        m.setStatus(WorkProjectMilestone.Status.SUBMITTED);
        var d = new WorkProjectDeliverable();
        d.setWorkProject(project);
        d.setMilestone(m);
        when(milestoneRepository.findById(42L)).thenReturn(Optional.of(m));
        when(deliverableRepository.findById(4L)).thenReturn(Optional.of(d));
        var approve = new DeliverableReviewRequest(WorkProjectDeliverable.ReviewStatus.ACCEPTED, null);
        var submit = new DeliverableRequest("Bản nháp", null, null, 42L);
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        assertThrows(UnauthorizedException.class, () -> service.reviewDeliverable(500L, 4L, approve));
        assertThrows(BadRequestException.class, () -> service.submitDeliverable(500L, submit));
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(UnauthorizedException.class, () -> service.submitDeliverable(500L, submit));
        service.reviewDeliverable(500L, 4L, approve);
        assertThrows(BadRequestException.class, () -> service.reviewDeliverable(500L, 4L, approve));
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        assertThrows(BadRequestException.class, () -> service.submitDeliverable(500L, submit));
        assertEquals(WorkProjectMilestone.Status.APPROVED, m.getStatus());
    }

    @Test
    void clientTaskChoicesAreTodoAndDoneOnly() {
        var project = existing(WorkProjectStatus.IN_PROGRESS);
        var task = new WorkProjectTask();
        task.setWorkProject(project);
        task.setAssignee(clientUser);
        when(taskRepository.findById(8L)).thenReturn(Optional.of(task));
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        for (var status : List.of(WorkProjectTask.Status.IN_PROGRESS, WorkProjectTask.Status.IN_REVIEW)) {
            assertThrows(BadRequestException.class, () -> service.updateTaskStatus(500L, 8L, new TaskStatusRequest(status)));
        }
        for (var status : List.of(WorkProjectTask.Status.DONE, WorkProjectTask.Status.TODO)) {
            service.updateTaskStatus(500L, 8L, new TaskStatusRequest(status));
            assertEquals(status, task.getStatus());
        }
    }

    @Test
    void unrelatedTasksKeepTheirStatusAndRespectTheirAssignee() {
        var project = existing(WorkProjectStatus.IN_PROGRESS);
        var t = new WorkProjectTask();
        t.setWorkProject(project);
        t.setAssignee(freelancerUser);
        t.setTitle("Rà soát: tài liệu khác");
        when(taskRepository.findById(3L)).thenReturn(Optional.of(t));
        var done = new TaskStatusRequest(WorkProjectTask.Status.DONE);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(UnauthorizedException.class, () -> service.updateTaskStatus(500L, 3L, done));
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        service.updateTaskStatus(500L, 3L, done);
        assertEquals(WorkProjectTask.Status.DONE, t.getStatus());
    }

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
    void cannotEnterBudgetWhenThereIsNoPlan() {
        application(StatusFreelancerJob.Approved);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        when(jobPlanWriter.milestonesOf(300L)).thenReturn(List.of());
        assertThrows(BadRequestException.class, () -> service.create(createReq()));
        verify(projectRepository, never()).saveAndFlush(any());
    }

    @Test
    void missingStoredAmountsCannotDefaultToJobCeilingAtProjectCreation() {
        application(StatusFreelancerJob.Approved);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        job.setToPrice(createReq().budget());
        when(jobPlanWriter.milestonesOf(300L)).thenReturn(List.of(new Milestone("A", null, 100, null, 1)));
        assertThrows(BadRequestException.class, () -> service.create(createReq()));
        verify(projectRepository, never()).saveAndFlush(any());
    }

    @Test
    void cannotAppendExtraMilestoneOncePlanIsFullyAllocated() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        p.setBudget(BigDecimal.valueOf(6000000));
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        WorkProjectMilestone m = new WorkProjectMilestone();
        m.setAmount(p.getBudget());
        when(milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(500L)).thenReturn(List.of(m));
        assertThrows(BadRequestException.class, () -> service.addMilestone(500L,
                new MilestoneRequest("B", null, null, null, null)));
        verify(milestoneRepository, never()).save(any());
    }

    @Test
    void rejectsPriceOutsideJobOrDifferentFromPlanEvenWhenInRange() {
        application(StatusFreelancerJob.Approved);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        job.setToPrice(new BigDecimal("14000000"));
        assertThrows(BadRequestException.class, () -> service.create(createReq()));
        job.setToPrice(new BigDecimal("20000000"));
        job.setFromPrice(new BigDecimal("16000000"));
        assertThrows(BadRequestException.class, () -> service.create(createReq()));
        job.setFromPrice(new BigDecimal("5000000"));
        when(jobPlanWriter.milestonesOf(300L)).thenReturn(List.of(new Milestone("A", null, 100, new BigDecimal("12000000"), 1)));
        assertThrows(BadRequestException.class, () -> service.create(createReq()));
        verify(projectRepository, never()).saveAndFlush(any());
    }

    @Test
    void milestoneCannotExceedUnallocatedBudgetOrLeaveProjectPartiallyFundedAtAcceptance() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        p.setBudget(BigDecimal.valueOf(6000000));
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        WorkProjectMilestone m = new WorkProjectMilestone();
        m.setAmount(BigDecimal.valueOf(4000000));
        m.setStatus(WorkProjectMilestone.Status.APPROVED);
        when(milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(500L)).thenReturn(List.of(m));
        assertThrows(BadRequestException.class, () -> service.addMilestone(500L,
                new MilestoneRequest("B", null, null, BigDecimal.valueOf(2000001), null)));
        verify(milestoneRepository, never()).save(any());
        p.setStatus(WorkProjectStatus.PENDING_ACCEPTANCE);
        assertThrows(BadRequestException.class, () -> service.accept(500L, null));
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
    void submissionAndAcceptanceRejectUnapprovedMilestonesEvenAtFullProgress() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        p.setProgressPercent(100);
        p.setPaymentType(WorkProject.PaymentType.MILESTONE);
        p.setBudget(BigDecimal.valueOf(6000000));
        var milestone = new WorkProjectMilestone();
        milestone.setAmount(p.getBudget());
        when(milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(500L)).thenReturn(List.of(milestone));
        for (var status : WorkProjectMilestone.Status.values()) {
            if (status == WorkProjectMilestone.Status.APPROVED) continue;
            milestone.setStatus(status);
            p.setStatus(WorkProjectStatus.IN_PROGRESS);
            when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
            assertThrows(BadRequestException.class, () -> service.submitForAcceptance(500L, null));
            assertEquals(WorkProjectStatus.IN_PROGRESS, p.getStatus());
            p.setStatus(WorkProjectStatus.PENDING_ACCEPTANCE);
            when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
            assertThrows(BadRequestException.class, () -> service.accept(500L, null));
            assertEquals(WorkProjectStatus.PENDING_ACCEPTANCE, p.getStatus());
        }
        verifyNoInteractions(historyRepository);
    }

    @Test
    void milestoneSubmissionRequiresAPlanWithTheExactBudget() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        p.setPaymentType(WorkProject.PaymentType.MILESTONE);
        p.setBudget(BigDecimal.valueOf(6000000));
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        assertThrows(BadRequestException.class, () -> service.submitForAcceptance(500L, null));
        var a = new WorkProjectMilestone();
        var b = new WorkProjectMilestone();
        a.setStatus(WorkProjectMilestone.Status.APPROVED);
        b.setStatus(WorkProjectMilestone.Status.APPROVED);
        a.setAmount(BigDecimal.valueOf(4000000));
        when(milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(500L)).thenReturn(List.of(a, b));
        for (long amount : new long[] {1999999, 2000001}) {
            b.setAmount(BigDecimal.valueOf(amount));
            assertEquals("project.milestoneBudgetMismatch",
                    assertThrows(BadRequestException.class, () -> service.submitForAcceptance(500L, null)).getMessage());
        }
        verifyNoInteractions(historyRepository);
        b.setAmount(new BigDecimal("2000000.00"));
        service.submitForAcceptance(500L, null);
        assertEquals(WorkProjectStatus.PENDING_ACCEPTANCE, p.getStatus());
        b.setAmount(BigDecimal.ZERO);
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(BadRequestException.class, () -> service.accept(500L, null));
        b.setAmount(BigDecimal.valueOf(2000000));
        service.accept(500L, null);
        assertEquals(WorkProjectStatus.COMPLETED, p.getStatus());
    }

    @Test
    void legacyProjectWithoutMilestonesStillRequiresTheAssignedFreelancer() {
        WorkProject p = existing(WorkProjectStatus.IN_PROGRESS);
        p.setBudget(BigDecimal.valueOf(6000000));
        when(currentUserService.requireCurrentUser()).thenReturn(clientAcc);
        assertThrows(UnauthorizedException.class, () -> service.submitForAcceptance(500L, null));
        when(currentUserService.requireCurrentUser()).thenReturn(freelancerAcc);
        service.submitForAcceptance(500L, null);
        assertEquals(WorkProjectStatus.PENDING_ACCEPTANCE, p.getStatus());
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
