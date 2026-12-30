package com.backend.service.impl.project;

import com.backend.dto.request.project.WorkProjectDTORequest.*;
import com.backend.dto.request.job.JobPlanDTORequest.Milestone;
import com.backend.service.impl.job.JobPlanWriter;
import com.backend.service.impl.job.PaymentPlan;
import com.backend.dto.response.project.WorkProjectDTOResponse.*;
import com.backend.entity.child.account.User;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.job.FreelancerJob;
import com.backend.entity.child.project.*;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusFreelancerJob;
import com.backend.enums.WorkProjectStatus;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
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
import com.backend.service.intf.project.WorkProjectService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

import static com.backend.service.CurrentUserService.forbidden;

/**
 * Nghiệp vụ dự án thực tế giữa Client và Freelancer.
 *
 * <p>Quy tắc chính:
 * <ul>
 *   <li>Chỉ Client sở hữu tin tuyển dụng mới tạo dự án, và chỉ từ hồ sơ ứng tuyển trạng thái Approved.</li>
 *   <li>Mọi chuyển trạng thái đều kiểm tra {@link WorkProjectStatus#canTransitionTo} và được ghi lịch sử.</li>
 *   <li>Tạm dừng: đồng hồ hạn chót đứng yên; khi tiếp tục, hạn chót được lùi thêm đúng thời gian tạm dừng,
 *       và thời gian tạm dừng không tính vào thời gian thực hiện.</li>
 *   <li>Hoàn thành chỉ khi Client nghiệm thu ở trạng thái PENDING_ACCEPTANCE và mọi milestone đã APPROVED.
 *       Hệ thống không tự đánh dấu hoàn thành.</li>
 *   <li>Thời gian: dùng giờ máy chủ ({@link Clock#systemDefaultZone()}), thống nhất với các bảng hiện có.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class WorkProjectServiceImpl implements WorkProjectService {

    private static final int MAX_PAGE_SIZE = 50;

    private final WorkProjectRepository projectRepository;
    private final JobPlanWriter jobPlanWriter;
    private final WorkProjectStatusHistoryRepository historyRepository;
    private final WorkProjectPauseRepository pauseRepository;
    private final WorkProjectExtensionRepository extensionRepository;
    private final WorkProjectMemberRepository memberRepository;
    private final WorkProjectMilestoneRepository milestoneRepository;
    private final WorkProjectTaskRepository taskRepository;
    private final WorkProjectDeliverableRepository deliverableRepository;
    private final DeliveryFiles deliveryFiles;
    private final FreelancerJobRepository freelancerJobRepository;
    private final ClientRepository clientRepository;
    private final FreelancerRepository freelancerRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;

    private Clock clock = Clock.systemDefaultZone();

    /** Cho kiểm thử: cố định thời gian. */
    void setClock(Clock clock) {
        this.clock = clock;
    }

    private LocalDateTime now() {
        return LocalDateTime.now(clock);
    }

    // =================================================================== truy vấn

    @Override
    @Transactional(readOnly = true)
    public PageResponse<WorkProjectResponse> listMine(Collection<WorkProjectStatus> statuses, String keyword,
                                                      int page, int size) {
        CurrentUser account = currentUserService.requireCurrentUser();
        Long clientId = null;
        Long freelancerId = null;
        if (account.getRole() == RoleUser.CLIENT) {
            clientId = requireClientOf(account).getId();
        } else if (account.getRole() == RoleUser.FREELANCER) {
            freelancerId = requireFreelancerOf(account).getId();
        }
        // ADMIN: xem tất cả
        return search(clientId, freelancerId, statuses, keyword, page, size);
    }

    private PageResponse<WorkProjectResponse> search(Long clientId, Long freelancerId,
                                                     Collection<WorkProjectStatus> statuses, String keyword,
                                                     int page, int size) {
        boolean anyStatus = statuses == null || statuses.isEmpty();
        Collection<WorkProjectStatus> statusParam = anyStatus ? List.of(WorkProjectStatus.values()) : statuses;
        String kw = (keyword == null || keyword.isBlank()) ? null : keyword.trim();
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "id"));
        Page<WorkProject> result = projectRepository.search(clientId, freelancerId, anyStatus, statusParam, kw, pageable);
        LocalDateTime now = now();
        return new PageResponse<>(result.getContent().stream().map(p -> toResponse(p, now)).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Override
    @Transactional(readOnly = true)
    public WorkProjectDetailResponse getDetail(Long id) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireParticipant(account, p);
        return toDetail(p);
    }

    // =================================================================== tạo & cập nhật

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse create(CreateRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        Client client = requireClientOf(account);

        FreelancerJob application = freelancerJobRepository.findForProjectCreation(req.freelancerJobId())
                .orElseThrow(() -> new NotFoundException("Không tìm thấy hồ sơ ứng tuyển."));
        if (application.getJob() == null || application.getJob().getClient() == null
                || !Objects.equals(application.getJob().getClient().getId(), client.getId())) {
            throw forbidden("Bạn chỉ có thể tạo dự án từ hồ sơ ứng tuyển vào công việc của mình.");
        }
        if (application.getStatus() != StatusFreelancerJob.Approved) {
            throw new BadRequestException("Chỉ tạo được dự án từ hồ sơ ứng tuyển đã được duyệt.");
        }
        if (projectRepository.existsByFreelancerJob_Id(application.getId())) {
            throw new BadRequestException("Hồ sơ ứng tuyển này đã có dự án.");
        }

        var job = application.getJob();
        List<Milestone> plan = jobPlanWriter.milestonesOf(job.getId());
        if (plan.isEmpty() || plan.stream().anyMatch(m -> m.getAmount() == null)) {
            throw new BadRequestException("Vui lòng bổ sung kế hoạch thanh toán vào tin trước khi tạo dự án.");
        }
        BigDecimal budget = PaymentPlan.resolve(plan, job.getFromPrice(), job.getToPrice());
        if (req.budget() == null || budget.compareTo(req.budget()) != 0) {
            throw new BadRequestException("Ngân sách dự án phải bằng tổng tiền các mốc. Vui lòng tải lại tin tuyển dụng.");
        }

        WorkProject p = new WorkProject();
        p.setCode("TMP-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16));
        p.setJob(application.getJob());
        p.setFreelancerJob(application);
        p.setClient(client);
        p.setFreelancer(application.getFreelancer());
        p.setManager(account.getUser());
        p.setTitle(notBlankOr(req.title(), application.getJob().getTitle()));
        p.setOverview(notBlankOr(req.overview(), application.getJob().getDescription()));
        p.setObjectives(req.objectives());
        p.setScopeOfWork(req.scopeOfWork());
        p.setRequirements(req.requirements());
        p.setTechnologies(req.technologies());
        p.setDeliverablesSummary(req.deliverablesSummary());
        p.setAcceptanceCriteria(req.acceptanceCriteria());
        p.setPriority(req.priority() != null ? req.priority() : WorkProject.Priority.MEDIUM);
        p.setBudget(budget);
        p.setPaymentType(WorkProject.PaymentType.MILESTONE);
        p.setPlannedEndDate(req.plannedEndDate());
        p.setOriginalEndDate(req.plannedEndDate());
        p.setStatus(WorkProjectStatus.NOT_STARTED);
        p = projectRepository.saveAndFlush(p);
        p.setCode(String.format("WN-%d-%06d", now().getYear(), p.getId()));
        copyMilestones(p, plan);

        addMember(p, account.getUser(), WorkProjectMember.Role.OWNER);
        if (p.getFreelancer().getUser() != null) {
            addMember(p, p.getFreelancer().getUser(), WorkProjectMember.Role.FREELANCER);
        }
        recordHistory(p, null, WorkProjectStatus.NOT_STARTED, account, "Tạo dự án từ hồ sơ ứng tuyển #" + application.getId());
        log.info("WorkProject {} created by account {} from freelancerJob {}", p.getCode(), account.getId(), application.getId());
        return toDetail(p);
    }

    /** Phân bổ thời gian đến hạn theo số ngày từng mốc, mốc cuối luôn trùng hạn dự án. */
    private void copyMilestones(WorkProject project, List<Milestone> plan) {
        LocalDateTime start = now();
        long seconds = Duration.between(start, project.getPlannedEndDate()).getSeconds();
        long days = plan.stream().mapToLong(m -> Objects.requireNonNullElse(m.getDurationDays(), 1)).sum();
        long elapsed = 0;
        List<WorkProjectMilestone> milestones = new ArrayList<>();
        for (Milestone source : plan) {
            WorkProjectMilestone m = new WorkProjectMilestone();
            m.setWorkProject(project);
            m.setTitle(source.getTitle());
            m.setDescription(source.getDescription());
            m.setSortOrder(milestones.size() + 1);
            m.setAmount(source.getAmount());
            elapsed += Objects.requireNonNullElse(source.getDurationDays(), 1);
            m.setDueDate(elapsed == days ? project.getPlannedEndDate()
                    : start.plusSeconds(Math.round(seconds * ((double) elapsed / days))));
            milestones.add(m);
        }
        milestoneRepository.saveAll(milestones);
        for (var milestone : milestones) createSteps(milestone);
    }

    private void createSteps(WorkProjectMilestone milestone) {
        taskRepository.saveAll(List.of(MilestoneStep.EXECUTION.create(milestone), MilestoneStep.REVIEW.create(milestone)));
    }

    private List<WorkProjectTask> milestoneTasks(WorkProjectMilestone milestone) {
        return taskRepository.findByWorkProject_IdAndMilestone_Id(milestone.getWorkProject().getId(), milestone.getId());
    }

    private void syncSteps(List<WorkProjectTask> tasks) {
        var time = now();
        for (var task : tasks) {
            var step = MilestoneStep.of(task);
            if (step != null) step.sync(task, time);
        }
    }

    @Transactional
    @Override
    public WorkProjectDetailResponse update(Long id, UpdateRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireClientOwnerOrAdmin(account, p);
        requireNotTerminal(p);
        if (req.title() != null && !req.title().isBlank()) p.setTitle(req.title().trim());
        if (req.overview() != null) p.setOverview(req.overview());
        if (req.objectives() != null) p.setObjectives(req.objectives());
        if (req.scopeOfWork() != null) p.setScopeOfWork(req.scopeOfWork());
        if (req.requirements() != null) p.setRequirements(req.requirements());
        if (req.technologies() != null) p.setTechnologies(req.technologies());
        if (req.deliverablesSummary() != null) p.setDeliverablesSummary(req.deliverablesSummary());
        if (req.acceptanceCriteria() != null) p.setAcceptanceCriteria(req.acceptanceCriteria());
        if (req.priority() != null) p.setPriority(req.priority());
        return toDetail(p);
    }

    @Transactional
    @Override
    public WorkProjectDetailResponse updateProgress(Long id, ProgressRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireAssignedFreelancer(account, p);
        if (p.getStatus() != WorkProjectStatus.IN_PROGRESS) {
            throw new BadRequestException("Chỉ cập nhật tiến độ khi dự án đang thực hiện.");
        }
        p.setProgressPercent(req.progressPercent());
        return toDetail(p);
    }

    // =================================================================== vòng đời

    @Transactional
    @Override
    public WorkProjectDetailResponse start(Long id) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireParticipant(account, p);
        transition(p, WorkProjectStatus.IN_PROGRESS, account, "Bắt đầu dự án");
        p.setStartDate(now());
        return toDetail(p);
    }

    @Transactional
    @Override
    public WorkProjectDetailResponse pause(Long id, ReasonRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireParticipant(account, p);
        String reason = req != null ? req.reason() : null;
        transition(p, WorkProjectStatus.PAUSED, account, reason);
        LocalDateTime now = now();
        p.setPausedAt(now);
        WorkProjectPause pause = new WorkProjectPause();
        pause.setWorkProject(p);
        pause.setPausedAt(now);
        pause.setReason(reason);
        pause.setPausedBy(account.getUser());
        pauseRepository.save(pause);
        return toDetail(p);
    }

    @Transactional
    @Override
    public WorkProjectDetailResponse resume(Long id) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireParticipant(account, p);
        transition(p, WorkProjectStatus.IN_PROGRESS, account, "Tiếp tục dự án");
        closeOpenPause(p, account);
        return toDetail(p);
    }

    /** Freelancer báo đã xong, chờ Client nghiệm thu. */
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse submitForAcceptance(Long id, ReasonRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = lockForMilestones(id);
        requireAssignedFreelancer(account, p);
        requireReadyForAcceptance(p);
        transition(p, WorkProjectStatus.PENDING_ACCEPTANCE, account, req != null ? req.reason() : null);
        return toDetail(p);
    }

    /** Cả hai bước dùng cùng điều kiện, sau khi khóa dự án như khi duyệt bàn giao. */
    private void requireReadyForAcceptance(WorkProject p) {
        var milestones = milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(p.getId());
        if (milestones.isEmpty() && p.getPaymentType() != WorkProject.PaymentType.MILESTONE) {
            return; // Dự án cũ trả trọn gói hoặc theo giờ, không có kế hoạch theo mốc.
        }
        if (milestones.isEmpty() || milestones.stream().anyMatch(m -> m.getStatus() != WorkProjectMilestone.Status.APPROVED)) {
            throw new BadRequestException("project.milestonesNotApproved");
        }
        if (allocatedBudget(milestones).compareTo(p.getBudget()) != 0) {
            throw new BadRequestException("project.milestoneBudgetMismatch");
        }
    }

    /** Client nghiệm thu: hoàn thành dự án. */
    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse accept(Long id, ReasonRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = lockForMilestones(id);
        requireClientOwnerOrAdmin(account, p);
        if (p.getStatus() != WorkProjectStatus.PENDING_ACCEPTANCE) {
            throw new BadRequestException("Chỉ nghiệm thu được khi dự án đang chờ nghiệm thu.");
        }
        requireReadyForAcceptance(p);
        transition(p, WorkProjectStatus.COMPLETED, account, req != null ? req.reason() : "Nghiệm thu dự án");
        LocalDateTime now = now();
        p.setActualEndDate(now);
        p.setAcceptedAt(now);
        p.setProgressPercent(100);
        return toDetail(p);
    }

    /** Client yêu cầu chỉnh sửa: quay lại IN_PROGRESS. */
    @Transactional
    @Override
    public WorkProjectDetailResponse requestRevision(Long id, ReasonRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireClientOwnerOrAdmin(account, p);
        if (p.getStatus() != WorkProjectStatus.PENDING_ACCEPTANCE) {
            throw new BadRequestException("Chỉ yêu cầu chỉnh sửa khi dự án đang chờ nghiệm thu.");
        }
        if (req == null || req.reason() == null || req.reason().isBlank()) {
            throw new BadRequestException("Vui lòng nêu nội dung cần chỉnh sửa.");
        }
        transition(p, WorkProjectStatus.IN_PROGRESS, account, req.reason());
        return toDetail(p);
    }

    @Transactional
    @Override
    public WorkProjectDetailResponse cancel(Long id, ReasonRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireParticipant(account, p);
        if (req == null || req.reason() == null || req.reason().isBlank()) {
            throw new BadRequestException("Vui lòng nêu lý do hủy dự án.");
        }
        if (p.getStatus() == WorkProjectStatus.PAUSED) {
            closeOpenPauseWithoutExtending(p, account);
        }
        transition(p, WorkProjectStatus.CANCELLED, account, req.reason());
        p.setCancelledReason(req.reason());
        p.setActualEndDate(now());
        return toDetail(p);
    }

    // =================================================================== gia hạn

    @Transactional
    @Override
    public WorkProjectDetailResponse requestExtension(Long id, ExtensionRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireParticipant(account, p);
        requireNotTerminal(p);
        if (p.getPlannedEndDate() == null || !req.newEndDate().isAfter(p.getPlannedEndDate())) {
            throw new BadRequestException("Ngày kết thúc mới phải sau hạn hiện tại.");
        }
        if (extensionRepository.existsByWorkProject_IdAndStatus(p.getId(), WorkProjectExtension.Status.PENDING)) {
            throw new BadRequestException("Đang có một yêu cầu gia hạn chờ xử lý.");
        }
        WorkProjectExtension ext = new WorkProjectExtension();
        ext.setWorkProject(p);
        ext.setPreviousEndDate(p.getPlannedEndDate());
        ext.setNewEndDate(req.newEndDate());
        ext.setReason(req.reason());
        ext.setRequestedBy(account.getUser());
        // Client chủ dự án (hoặc Admin) tự gia hạn thì duyệt ngay.
        if (isClientOwner(account, p) || currentUserService.isAdmin(account)) {
            applyExtension(p, ext, account);
        }
        extensionRepository.save(ext);
        return toDetail(p);
    }

    @Transactional
    @Override
    public WorkProjectDetailResponse decideExtension(Long id, Long extensionId, DecisionRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireClientOwnerOrAdmin(account, p);
        WorkProjectExtension ext = extensionRepository.findById(extensionId)
                .filter(e -> Objects.equals(e.getWorkProject().getId(), p.getId()))
                .orElseThrow(() -> new NotFoundException("Không tìm thấy yêu cầu gia hạn."));
        if (ext.getStatus() != WorkProjectExtension.Status.PENDING) {
            throw new BadRequestException("Yêu cầu gia hạn đã được xử lý.");
        }
        requireNotTerminal(p);
        if (Boolean.TRUE.equals(req.approve())) {
            if (!ext.getNewEndDate().isAfter(p.getPlannedEndDate())) {
                throw new BadRequestException("Ngày gia hạn không còn sau hạn hiện tại.");
            }
            applyExtension(p, ext, account);
        } else {
            ext.setStatus(WorkProjectExtension.Status.REJECTED);
            ext.setDecidedBy(account.getUser());
            ext.setDecidedAt(now());
        }
        return toDetail(p);
    }

    private void applyExtension(WorkProject p, WorkProjectExtension ext, CurrentUser account) {
        ext.setStatus(WorkProjectExtension.Status.APPROVED);
        ext.setDecidedBy(account.getUser());
        ext.setDecidedAt(now());
        p.setPlannedEndDate(ext.getNewEndDate());
        p.setExtensionCount(p.getExtensionCount() + 1);
    }

    // =================================================================== milestone / task / bàn giao

    private WorkProject lockForMilestones(Long id) {
        return projectRepository.findForMilestoneUpdate(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dự án."));
    }

    private static BigDecimal allocatedBudget(List<WorkProjectMilestone> milestones) {
        return milestones.stream()
                .map(WorkProjectMilestone::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse addMilestone(Long id, MilestoneRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = lockForMilestones(id);
        requireClientOwnerOrAdmin(account, p);
        requireNotTerminal(p);
        BigDecimal amount = Objects.requireNonNullElse(req.amount(), BigDecimal.ZERO);
        var existing = milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(id);
        BigDecimal remaining = p.getBudget().subtract(allocatedBudget(existing));
        if (remaining.signum() <= 0) {
            throw new BadRequestException("Đã phân bổ hết ngân sách dự án cho các mốc thanh toán.");
        }
        if (amount.signum() < 0 || amount.stripTrailingZeros().scale() > 0 || amount.compareTo(remaining) > 0) {
            throw new BadRequestException("Số tiền mốc phải là số nguyên không âm và không vượt ngân sách còn lại.");
        }
        WorkProjectMilestone m = new WorkProjectMilestone();
        m.setWorkProject(p);
        m.setTitle(req.title().trim());
        m.setDescription(req.description());
        m.setSortOrder(req.sortOrder() != null ? req.sortOrder() :
                existing.stream().mapToInt(WorkProjectMilestone::getSortOrder).max().orElse(0) + 1);
        m.setAmount(amount);
        m.setDueDate(req.dueDate());
        milestoneRepository.save(m);
        createSteps(m);
        return toDetail(p);
    }

    @Transactional
    @Override
    public WorkProjectDetailResponse addTask(Long id, TaskRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = loadProject(id);
        requireParticipant(account, p);
        requireNotTerminal(p);
        WorkProjectTask t = new WorkProjectTask();
        t.setWorkProject(p);
        t.setTitle(req.title().trim());
        t.setDescription(req.description());
        t.setMilestone(req.milestoneId() != null ? loadMilestone(p, req.milestoneId()) : null);
        if (MilestoneStep.of(t) != null) {
            throw new BadRequestException("Mốc đã có bước thực hiện và rà soát. Hãy đặt tên khác cho công việc bổ sung.");
        }
        if (req.assigneeUserId() != null) {
            if (!memberRepository.existsByWorkProject_IdAndUser_IdAndLeftAtIsNull(p.getId(), req.assigneeUserId())) {
                throw new BadRequestException("Người được giao phải là thành viên dự án.");
            }
            t.setAssignee(userRepository.findById(req.assigneeUserId())
                    .orElseThrow(() -> new NotFoundException("Không tìm thấy người dùng.")));
        } else {
            t.setAssignee(p.getFreelancer().getUser());
        }
        t.setSortOrder(req.sortOrder() != null ? req.sortOrder() : 0);
        t.setDueDate(req.dueDate());
        taskRepository.save(t);
        return toDetail(p);
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse updateTaskStatus(Long id, Long taskId, TaskStatusRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = lockForMilestones(id);
        requireParticipant(account, p);
        requireNotTerminal(p);
        WorkProjectTask t = taskRepository.findById(taskId)
                .filter(x -> Objects.equals(x.getWorkProject().getId(), p.getId()))
                .orElseThrow(() -> new NotFoundException("Không tìm thấy công việc."));
        var step = MilestoneStep.of(t);
        if (step == MilestoneStep.REVIEW) {
            requireClientOwnerOrAdmin(account, p);
            throw new BadRequestException("Hãy rà soát sản phẩm trong tab Bàn giao.");
        }
        if (step == MilestoneStep.EXECUTION) {
            requireAssignedFreelancer(account, p);
            if (p.getStatus() != WorkProjectStatus.IN_PROGRESS && p.getStatus() != WorkProjectStatus.PENDING_ACCEPTANCE) {
                throw new BadRequestException("Hãy bắt đầu hoặc tiếp tục dự án trước khi thực hiện mốc.");
            }
            requireOpenMilestone(t.getMilestone());
        } else if (t.getAssignee() != null && !currentUserService.isAdmin(account)
                && (account.getUser() == null || !Objects.equals(t.getAssignee().getId(), account.getUser().getId()))) {
            throw forbidden("Chỉ người được giao mới có thể cập nhật công việc này.");
        }
        if (account.getRole() == RoleUser.FREELANCER && req.status() != WorkProjectTask.Status.IN_PROGRESS
                && req.status() != WorkProjectTask.Status.DONE) {
            throw new BadRequestException("Freelancer chỉ được chọn Đang làm hoặc Hoàn thành.");
        }
        if (account.getRole() == RoleUser.CLIENT && req.status() != WorkProjectTask.Status.TODO
                && req.status() != WorkProjectTask.Status.DONE) {
            throw new BadRequestException("Nhà tuyển dụng chỉ được chọn Cần làm hoặc Hoàn thành.");
        }
        if (step == MilestoneStep.EXECUTION) {
            t.getMilestone().setStatus(WorkProjectMilestone.Status.IN_PROGRESS);
        }
        if (t.getStatus() != req.status()) {
            t.setStatus(req.status());
            t.setCompletedAt(req.status() == WorkProjectTask.Status.DONE ? now() : null);
        }
        return toDetail(p);
    }

    private static void requireOpenMilestone(WorkProjectMilestone milestone) {
        if (milestone.getStatus() == WorkProjectMilestone.Status.SUBMITTED
                || milestone.getStatus() == WorkProjectMilestone.Status.APPROVED) {
            throw new BadRequestException("Mốc đang chờ rà soát hoặc đã được duyệt.");
        }
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse submitDeliverable(Long id, DeliverableRequest req) {
        return submitDeliverable(id, req, null);
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse submitDeliverable(Long id, DeliverableRequest req, MultipartFile file) {
        CurrentUser account = currentUserService.requireCurrentUser();
        if (file != null && req.fileUrl() != null && !req.fileUrl().isBlank()) {
            throw new BadRequestException("error.request.invalid");
        }
        WorkProject p = lockForMilestones(id);
        requireAssignedFreelancer(account, p);
        if (p.getStatus() != WorkProjectStatus.IN_PROGRESS && p.getStatus() != WorkProjectStatus.PENDING_ACCEPTANCE) {
            throw new BadRequestException("Chỉ nộp sản phẩm khi dự án đang thực hiện hoặc chờ nghiệm thu.");
        }
        WorkProjectDeliverable d = new WorkProjectDeliverable();
        d.setWorkProject(p);
        d.setTitle(req.title().trim());
        d.setFileUrl(req.fileUrl());
        d.setNote(req.note());
        d.setSubmittedBy(account.getUser());
        if (req.milestoneId() != null) {
            WorkProjectMilestone m = loadMilestone(p, req.milestoneId());
            requireOpenMilestone(m);
            var tasks = milestoneTasks(m);
            boolean ready = m.getStatus() == WorkProjectMilestone.Status.IN_PROGRESS
                    && tasks.stream().anyMatch(t -> MilestoneStep.of(t) == MilestoneStep.EXECUTION
                    && (t.getStatus() == WorkProjectTask.Status.IN_PROGRESS || t.getStatus() == WorkProjectTask.Status.DONE));
            if (!ready) {
                throw new BadRequestException("Hãy chuyển bước thực hiện của mốc này sang Đang làm trước khi bàn giao.");
            }
            d.setMilestone(m);
            m.setStatus(WorkProjectMilestone.Status.SUBMITTED);
            syncSteps(tasks);
        } else if (!milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(id).isEmpty()) {
            throw new BadRequestException("Vui lòng chọn mốc đang thực hiện để bàn giao.");
        }
        deliverableRepository.save(d);
        if (file != null) d.setFileUrl(deliveryFiles.store(id, d.getId(), file));
        return toDetail(p);
    }

    @Transactional(readOnly = true)
    @Override
    public DeliveryFiles.Download downloadDeliverable(Long id, Long deliverableId, UUID key) {
        requireParticipant(currentUserService.requireCurrentUser(), loadProject(id));
        var d = deliverableRepository.findById(deliverableId)
                .filter(item -> Objects.equals(item.getWorkProject().getId(), id))
                .orElseThrow(() -> new NotFoundException("error.path.notFound"));
        return deliveryFiles.open(id, deliverableId, key, d.getFileUrl());
    }

    @Transactional(isolation = org.springframework.transaction.annotation.Isolation.READ_COMMITTED)
    @Override
    public WorkProjectDetailResponse reviewDeliverable(Long id, Long deliverableId, DeliverableReviewRequest req) {
        CurrentUser account = currentUserService.requireCurrentUser();
        WorkProject p = lockForMilestones(id);
        requireClientOwnerOrAdmin(account, p);
        requireNotTerminal(p);
        if (req.reviewStatus() == WorkProjectDeliverable.ReviewStatus.PENDING) {
            throw new BadRequestException("Kết quả nghiệm thu không hợp lệ.");
        }
        WorkProjectDeliverable d = deliverableRepository.findById(deliverableId)
                .filter(x -> Objects.equals(x.getWorkProject().getId(), p.getId()))
                .orElseThrow(() -> new NotFoundException("Không tìm thấy sản phẩm bàn giao."));
        if (d.getReviewStatus() != WorkProjectDeliverable.ReviewStatus.PENDING
                || (d.getMilestone() != null && d.getMilestone().getStatus() != WorkProjectMilestone.Status.SUBMITTED)) {
            throw new BadRequestException("Sản phẩm không còn chờ rà soát.");
        }
        d.setReviewStatus(req.reviewStatus());
        d.setReviewNote(req.reviewNote());
        d.setReviewedBy(account.getUser());
        d.setReviewedAt(now());
        WorkProjectMilestone m = d.getMilestone();
        if (m != null) {
            if (req.reviewStatus() == WorkProjectDeliverable.ReviewStatus.ACCEPTED) {
                m.setStatus(WorkProjectMilestone.Status.APPROVED);
                m.setCompletedAt(now());
            } else {
                m.setStatus(req.reviewStatus() == WorkProjectDeliverable.ReviewStatus.REJECTED
                        ? WorkProjectMilestone.Status.PENDING : WorkProjectMilestone.Status.IN_PROGRESS);
                m.setCompletedAt(null);
            }
            syncSteps(milestoneTasks(m));
        }
        return toDetail(p);
    }

    // =================================================================== tác vụ định kỳ

    /** Mỗi giờ: dự án chưa bắt đầu mà đã quá hạn dự kiến -> EXPIRED. Không động tới dự án đang chạy. */
    @Scheduled(cron = "0 5 * * * *")
    @Transactional
    public void expireStaleProjects() {
        List<WorkProject> stale = projectRepository.findByStatusAndPlannedEndBefore(WorkProjectStatus.NOT_STARTED, now());
        for (WorkProject p : stale) {
            WorkProjectStatus from = p.getStatus();
            p.setStatus(WorkProjectStatus.EXPIRED);
            recordHistory(p, from, WorkProjectStatus.EXPIRED, null, "Hệ thống: quá hạn mà chưa bắt đầu");
        }
        if (!stale.isEmpty()) log.info("Expired {} work project(s) that never started", stale.size());
    }

    // =================================================================== hỗ trợ

    private void transition(WorkProject p, WorkProjectStatus to, CurrentUser by, String reason) {
        WorkProjectStatus from = p.getStatus();
        if (!from.canTransitionTo(to)) {
            throw new BadRequestException("Không thể chuyển dự án từ " + from + " sang " + to + ".");
        }
        p.setStatus(to);
        recordHistory(p, from, to, by, reason);
    }

    private void recordHistory(WorkProject p, WorkProjectStatus from, WorkProjectStatus to, CurrentUser by, String reason) {
        WorkProjectStatusHistory h = new WorkProjectStatusHistory();
        h.setWorkProject(p);
        h.setFromStatus(from != null ? from.name() : null);
        h.setToStatus(to.name());
        h.setChangedBy(by != null ? by.getUser() : null);
        h.setReason(reason);
        historyRepository.save(h);
    }

    /** Kết thúc lần tạm dừng đang mở; lùi hạn chót thêm đúng khoảng tạm dừng. */
    private void closeOpenPause(WorkProject p, CurrentUser by) {
        LocalDateTime now = now();
        if (p.getPausedAt() != null) {
            long seconds = Math.max(0, Duration.between(p.getPausedAt(), now).getSeconds());
            p.setTotalPausedSeconds(p.getTotalPausedSeconds() + seconds);
            if (p.getPlannedEndDate() != null) {
                p.setPlannedEndDate(p.getPlannedEndDate().plusSeconds(seconds));
            }
            p.setPausedAt(null);
        }
        pauseRepository.findFirstByWorkProject_IdAndResumedAtIsNullOrderByPausedAtDesc(p.getId()).ifPresent(pause -> {
            pause.setResumedAt(now);
            pause.setResumedBy(by.getUser());
        });
    }

    /** Hủy khi đang tạm dừng: ghi nhận thời gian tạm dừng nhưng không lùi hạn. */
    private void closeOpenPauseWithoutExtending(WorkProject p, CurrentUser by) {
        LocalDateTime now = now();
        if (p.getPausedAt() != null) {
            long seconds = Math.max(0, Duration.between(p.getPausedAt(), now).getSeconds());
            p.setTotalPausedSeconds(p.getTotalPausedSeconds() + seconds);
            p.setPausedAt(null);
        }
        pauseRepository.findFirstByWorkProject_IdAndResumedAtIsNullOrderByPausedAtDesc(p.getId()).ifPresent(pause -> {
            pause.setResumedAt(now);
            pause.setResumedBy(by.getUser());
        });
    }

    private void addMember(WorkProject p, User user, WorkProjectMember.Role role) {
        if (user == null || memberRepository.existsByWorkProject_IdAndUser_IdAndLeftAtIsNull(p.getId(), user.getId())) {
            return;
        }
        WorkProjectMember m = new WorkProjectMember();
        m.setWorkProject(p);
        m.setUser(user);
        m.setRole(role);
        memberRepository.save(m);
    }

    private WorkProject loadProject(Long id) {
        return projectRepository.findDetailById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dự án."));
    }

    private WorkProjectMilestone loadMilestone(WorkProject p, Long milestoneId) {
        return milestoneRepository.findById(milestoneId)
                .filter(m -> Objects.equals(m.getWorkProject().getId(), p.getId()))
                .orElseThrow(() -> new NotFoundException("Không tìm thấy milestone."));
    }

    private Client requireClientOf(CurrentUser account) {
        if (account.getRole() != RoleUser.CLIENT || account.getUser() == null) {
            throw forbidden("Chức năng này dành cho nhà tuyển dụng.");
        }
        return clientRepository.findByUserId(account.getUser().getId())
                .orElseThrow(() -> forbidden("Không tìm thấy hồ sơ nhà tuyển dụng."));
    }

    private Freelancer requireFreelancerOf(CurrentUser account) {
        if (account.getRole() != RoleUser.FREELANCER || account.getUser() == null) {
            throw forbidden("Chức năng này dành cho freelancer.");
        }
        return freelancerRepository.findByUserId(account.getUser().getId())
                .orElseThrow(() -> forbidden("Không tìm thấy hồ sơ freelancer."));
    }

    private boolean isClientOwner(CurrentUser account, WorkProject p) {
        return account.getUser() != null && p.getClient().getUser() != null
                && Objects.equals(p.getClient().getUser().getId(), account.getUser().getId());
    }

    private boolean isAssignedFreelancer(CurrentUser account, WorkProject p) {
        return account.getUser() != null && p.getFreelancer().getUser() != null
                && Objects.equals(p.getFreelancer().getUser().getId(), account.getUser().getId());
    }

    private void requireParticipant(CurrentUser account, WorkProject p) {
        if (currentUserService.isAdmin(account) || isClientOwner(account, p) || isAssignedFreelancer(account, p)) return;
        if (account.getUser() != null
                && memberRepository.existsByWorkProject_IdAndUser_IdAndLeftAtIsNull(p.getId(), account.getUser().getId())) return;
        throw forbidden("Bạn không tham gia dự án này.");
    }

    private void requireClientOwnerOrAdmin(CurrentUser account, WorkProject p) {
        if (!isClientOwner(account, p) && !currentUserService.isAdmin(account)) {
            throw forbidden("Chỉ nhà tuyển dụng sở hữu dự án mới thực hiện được thao tác này.");
        }
    }

    private void requireAssignedFreelancer(CurrentUser account, WorkProject p) {
        if (!isAssignedFreelancer(account, p)) {
            throw forbidden("Chỉ freelancer được giao dự án mới thực hiện được thao tác này.");
        }
    }

    private static void requireNotTerminal(WorkProject p) {
        if (p.getStatus().isTerminal()) {
            throw new BadRequestException("Dự án đã kết thúc, không thể thay đổi.");
        }
    }

    private static String notBlankOr(String value, String fallback) {
        return value != null && !value.isBlank() ? value.trim() : fallback;
    }

    // =================================================================== ánh xạ DTO

    private WorkProjectResponse toResponse(WorkProject p, LocalDateTime now) {
        Duration remaining = p.remainingDuration(now);
        return new WorkProjectResponse(
                p.getId(), p.getCode(), p.getTitle(), p.getStatus(), p.getPriority(), p.getBudget(),
                p.getPaymentType(), p.getProgressPercent(),
                p.getJob() != null ? p.getJob().getId() : null,
                p.getJob() != null ? p.getJob().getTitle() : null,
                p.getFreelancerJob() != null ? p.getFreelancerJob().getId() : null,
                party(p.getClient() != null ? p.getClient().getId() : null, p.getClient() != null ? p.getClient().getUser() : null),
                party(p.getFreelancer() != null ? p.getFreelancer().getId() : null, p.getFreelancer() != null ? p.getFreelancer().getUser() : null),
                p.getStartDate(), p.getPlannedEndDate(), p.getOriginalEndDate(), p.getActualEndDate(), p.getPausedAt(),
                p.getExtensionCount(), p.getAcceptedAt(), p.getCreatedAt(), p.getUpdatedAt(),
                p.elapsedWorkingDuration(now).getSeconds(),
                p.pausedDuration(p.getActualEndDate() != null ? p.getActualEndDate() : now).getSeconds(),
                remaining != null ? remaining.getSeconds() : null,
                p.isOverdue(now),
                p.getStatus().isActive(),
                new ArrayList<>(p.getStatus().allowedNext()));
    }

    private static PartyResponse party(Long id, User u) {
        if (u == null) return new PartyResponse(id, null, null, null);
        String name = ((u.getLastName() != null ? u.getLastName() + " " : "") + (u.getFirstName() != null ? u.getFirstName() : "")).trim();
        return new PartyResponse(id, u.getId(), name, u.getImage());
    }

    private WorkProjectDetailResponse toDetail(WorkProject p) {
        Long id = p.getId();
        return new WorkProjectDetailResponse(
                toResponse(p, now()),
                p.getOverview(), p.getObjectives(), p.getScopeOfWork(), p.getRequirements(), p.getTechnologies(),
                p.getDeliverablesSummary(), p.getAcceptanceCriteria(), p.getCancelledReason(),
                milestoneRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(id).stream()
                        .map(m -> new MilestoneResponse(m.getId(), m.getTitle(), m.getDescription(), m.getSortOrder(),
                                m.getAmount(), m.getDueDate(), m.getStatus(), m.getCompletedAt())).toList(),
                taskRepository.findByWorkProject_IdOrderBySortOrderAscIdAsc(id).stream()
                        .map(t -> new TaskResponse(t.getId(), t.getMilestone() != null ? t.getMilestone().getId() : null,
                                t.getTitle(), t.getDescription(), t.getAssignee() != null ? t.getAssignee().getId() : null,
                                t.getStatus(), t.getSortOrder(), t.getDueDate(), t.getCompletedAt())).toList(),
                deliverableRepository.findByWorkProject_IdOrderBySubmittedAtDesc(id).stream()
                        .map(d -> new DeliverableResponse(d.getId(), d.getMilestone() != null ? d.getMilestone().getId() : null,
                                d.getTitle(), d.getFileUrl(), d.getNote(),
                                d.getSubmittedBy() != null ? d.getSubmittedBy().getId() : null, d.getSubmittedAt(),
                                d.getReviewStatus(), d.getReviewedAt(), d.getReviewNote())).toList(),
                extensionRepository.findByWorkProject_IdOrderByRequestedAtDesc(id).stream()
                        .map(e -> new ExtensionResponse(e.getId(), e.getPreviousEndDate(), e.getNewEndDate(), e.getReason(),
                                e.getStatus(), e.getRequestedBy() != null ? e.getRequestedBy().getId() : null,
                                e.getRequestedAt(), e.getDecidedAt())).toList(),
                historyRepository.findByWorkProject_IdOrderByChangedAtAsc(id).stream()
                        .map(h -> new HistoryResponse(h.getFromStatus(), h.getToStatus(),
                                h.getChangedBy() != null ? h.getChangedBy().getId() : null, h.getReason(), h.getChangedAt()))
                        .toList());
    }
}
