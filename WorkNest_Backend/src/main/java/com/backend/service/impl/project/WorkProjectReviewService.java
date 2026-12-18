package com.backend.service.impl.project;

import com.backend.dto.request.job.ClientReviewDTORequest;
import com.backend.dto.request.job.FreelancerReviewDTORequest;
import com.backend.dto.response.project.WorkProjectReviewResponse;
import com.backend.dto.response.project.WorkProjectReviewResponse.Review;
import com.backend.entity.child.job.FreelancerJob;
import com.backend.entity.child.project.WorkProject;
import com.backend.enums.WorkProjectStatus;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.WorkProjectRepository;
import com.backend.service.CurrentUserService;
import com.backend.service.CurrentUserService.CurrentUser;
import com.backend.service.intf.job.FreelancerJobService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Objects;

/**
 * Đánh giá hai chiều gắn với dự án: chỉ mở khi dự án đã nghiệm thu (COMPLETED).
 * Dữ liệu vẫn lưu ở {@code client_review} / {@code freelancer_review} qua hồ sơ ứng tuyển của dự án,
 * nên điểm hiện trên hồ sơ freelancer/client như trước. Kiểm tra quyền, trùng lặp, thang điểm do
 * {@link FreelancerJobService} đảm nhận.
 */
@Service
@RequiredArgsConstructor
public class WorkProjectReviewService {

    private final WorkProjectRepository projectRepository;
    private final CurrentUserService currentUserService;
    private final FreelancerJobService freelancerJobService;

    @Transactional(readOnly = true)
    public WorkProjectReviewResponse get(Long projectId) {
        CurrentUser me = currentUserService.requireCurrentUser();
        WorkProject p = load(projectId);
        String role = roleOf(me, p);
        if (role == null && !currentUserService.isAdmin(me)) throw CurrentUserService.forbidden("auth.forbidden");
        return toResponse(p, role);
    }

    @Transactional
    public WorkProjectReviewResponse review(Long projectId, WorkProjectReviewResponse.Request req) {
        CurrentUser me = currentUserService.requireCurrentUser();
        WorkProject p = load(projectId);
        String role = roleOf(me, p);
        if (role == null) throw CurrentUserService.forbidden("auth.forbidden");
        if (p.getStatus() != WorkProjectStatus.COMPLETED) throw new BadRequestException("review.projectNotCompleted");
        FreelancerJob application = p.getFreelancerJob();
        if (application == null) throw new BadRequestException("review.projectNoApplication");
        if (req == null) throw new BadRequestException("review.ratingRange");

        String note = req.note() == null ? "" : req.note().strip();
        if ("CLIENT".equals(role)) {
            freelancerJobService.freelancerReview(application.getId(), new ClientReviewDTORequest(req.rating(), note));
        } else {
            freelancerJobService.clientReview(application.getId(), new FreelancerReviewDTORequest(req.rating(), note));
        }
        return toResponse(p, role);
    }

    private WorkProject load(Long id) {
        return projectRepository.findDetailById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy dự án."));
    }

    /** CLIENT nếu là client sở hữu dự án, FREELANCER nếu là freelancer được giao, ngược lại null. */
    private static String roleOf(CurrentUser me, WorkProject p) {
        Long userId = me.getUser() == null ? null : me.getUser().getId();
        if (userId == null) return null;
        if (p.getClient() != null && p.getClient().getUser() != null
                && Objects.equals(p.getClient().getUser().getId(), userId)) return "CLIENT";
        if (p.getFreelancer() != null && p.getFreelancer().getUser() != null
                && Objects.equals(p.getFreelancer().getUser().getId(), userId)) return "FREELANCER";
        return null;
    }

    private static WorkProjectReviewResponse toResponse(WorkProject p, String role) {
        FreelancerJob a = p.getFreelancerJob();
        Review byClient = a == null || a.getClientReview() == null ? null
                : new Review(a.getClientReview().getId(), a.getClientReview().getRating(), a.getClientReview().getNote());
        Review byFreelancer = a == null || a.getFreelancerReview() == null ? null
                : new Review(a.getFreelancerReview().getId(), a.getFreelancerReview().getRating(), a.getFreelancerReview().getNote());
        boolean mineMissing = ("CLIENT".equals(role) && byClient == null) || ("FREELANCER".equals(role) && byFreelancer == null);
        boolean canReview = p.getStatus() == WorkProjectStatus.COMPLETED && a != null && mineMissing;
        return new WorkProjectReviewResponse(p.getId(), p.getStatus().name(), a == null ? null : a.getId(),
                role, canReview, byClient, byFreelancer);
    }
}
