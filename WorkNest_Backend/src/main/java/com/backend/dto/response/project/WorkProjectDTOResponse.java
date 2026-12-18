package com.backend.dto.response.project;

import com.backend.entity.child.project.WorkProject;
import com.backend.entity.child.project.WorkProjectDeliverable;
import com.backend.entity.child.project.WorkProjectExtension;
import com.backend.entity.child.project.WorkProjectMilestone;
import com.backend.entity.child.project.WorkProjectTask;
import com.backend.enums.WorkProjectStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/** Dữ liệu trả về của API dự án thực tế. Không trả entity trực tiếp. */
public final class WorkProjectDTOResponse {

    private WorkProjectDTOResponse() {
    }

    // ------------------------------------------------------------------ response

    public record PartyResponse(Long id, Long userId, String name, String avatar) {
    }

    /** Thông tin tóm tắt + các chỉ số thời gian đã tính sẵn (giây) để frontend hiển thị. */
    public record WorkProjectResponse(
            Long id,
            String code,
            String title,
            WorkProjectStatus status,
            WorkProject.Priority priority,
            BigDecimal budget,
            WorkProject.PaymentType paymentType,
            Integer progressPercent,
            Long jobId,
            String jobTitle,
            Long freelancerJobId,
            PartyResponse client,
            PartyResponse freelancer,
            LocalDateTime startDate,
            LocalDateTime plannedEndDate,
            LocalDateTime originalEndDate,
            LocalDateTime actualEndDate,
            LocalDateTime pausedAt,
            Integer extensionCount,
            LocalDateTime acceptedAt,
            LocalDateTime createdAt,
            LocalDateTime updatedAt,
            Long elapsedWorkingSeconds,
            Long pausedSeconds,
            Long remainingSeconds,
            boolean overdue,
            boolean active,
            List<WorkProjectStatus> allowedNextStatuses) {
    }

    public record WorkProjectDetailResponse(
            WorkProjectResponse summary,
            String overview,
            String objectives,
            String scopeOfWork,
            String requirements,
            String technologies,
            String deliverablesSummary,
            String acceptanceCriteria,
            String cancelledReason,
            List<MilestoneResponse> milestones,
            List<TaskResponse> tasks,
            List<DeliverableResponse> deliverables,
            List<ExtensionResponse> extensions,
            List<HistoryResponse> history) {
    }

    public record MilestoneResponse(Long id, String title, String description, Integer sortOrder, BigDecimal amount,
                                    LocalDateTime dueDate, WorkProjectMilestone.Status status,
                                    LocalDateTime completedAt) {
    }

    public record TaskResponse(Long id, Long milestoneId, String title, String description, Long assigneeUserId,
                               WorkProjectTask.Status status, Integer sortOrder, LocalDateTime dueDate,
                               LocalDateTime completedAt) {
    }

    public record DeliverableResponse(Long id, Long milestoneId, String title, String fileUrl, String note,
                                      Long submittedByUserId, LocalDateTime submittedAt,
                                      WorkProjectDeliverable.ReviewStatus reviewStatus, LocalDateTime reviewedAt,
                                      String reviewNote) {
    }

    public record ExtensionResponse(Long id, LocalDateTime previousEndDate, LocalDateTime newEndDate, String reason,
                                    WorkProjectExtension.Status status, Long requestedByUserId,
                                    LocalDateTime requestedAt, LocalDateTime decidedAt) {
    }

    public record HistoryResponse(String fromStatus, String toStatus, Long changedByUserId, String reason,
                                  LocalDateTime changedAt) {
    }

    public record PageResponse<T>(List<T> items, int page, int size, long totalItems, int totalPages) {
    }
}
