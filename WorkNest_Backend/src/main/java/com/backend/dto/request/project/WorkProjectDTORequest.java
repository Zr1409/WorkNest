package com.backend.dto.request.project;

import com.backend.entity.child.project.WorkProject;
import com.backend.entity.child.project.WorkProjectDeliverable;
import com.backend.entity.child.project.WorkProjectTask;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Dữ liệu gửi lên cho API dự án thực tế (/api/v1/work-projects).
 * Dự án dùng chung cho Client và Freelancer; quyền từng thao tác kiểm tra trong WorkProjectServiceImpl.
 */
public final class WorkProjectDTORequest {

    private WorkProjectDTORequest() {
    }

    // ------------------------------------------------------------------ request

    /** Client tạo dự án từ một hồ sơ ứng tuyển đã được duyệt (status = Approved). */
    public record CreateRequest(
            @NotNull Long freelancerJobId,
            @Size(max = 255) String title,
            String overview,
            String objectives,
            String scopeOfWork,
            String requirements,
            @Size(max = 500) String technologies,
            String deliverablesSummary,
            String acceptanceCriteria,
            WorkProject.Priority priority,
            @NotNull @DecimalMin("0") BigDecimal budget,
            WorkProject.PaymentType paymentType,
            @NotNull @Future LocalDateTime plannedEndDate) {
    }

    /** Cập nhật thông tin mô tả (không đổi trạng thái/thời gian). */
    public record UpdateRequest(
            @Size(max = 255) String title,
            String overview,
            String objectives,
            String scopeOfWork,
            String requirements,
            @Size(max = 500) String technologies,
            String deliverablesSummary,
            String acceptanceCriteria,
            WorkProject.Priority priority) {
    }

    /** Lý do kèm theo một thao tác (tạm dừng, hủy, yêu cầu sửa...). */
    public record ReasonRequest(@Size(max = 500) String reason) {
    }

    public record ProgressRequest(@NotNull @Min(0) @Max(100) Integer progressPercent) {
    }

    public record ExtensionRequest(@NotNull @Future LocalDateTime newEndDate, @Size(max = 500) String reason) {
    }

    public record DecisionRequest(@NotNull Boolean approve, @Size(max = 500) String note) {
    }

    public record MilestoneRequest(
            @NotBlank @Size(max = 255) String title,
            String description,
            Integer sortOrder,
            @DecimalMin("0") BigDecimal amount,
            LocalDateTime dueDate) {
    }

    public record TaskRequest(
            @NotBlank @Size(max = 255) String title,
            String description,
            Long milestoneId,
            Long assigneeUserId,
            Integer sortOrder,
            LocalDateTime dueDate) {
    }

    public record TaskStatusRequest(@NotNull WorkProjectTask.Status status) {
    }

    public record DeliverableRequest(
            @NotBlank @Size(max = 255) String title,
            @Size(max = 1000)
            @jakarta.validation.constraints.Pattern(regexp = "^$|^[Hh][Tt][Tt][Pp][Ss]?://\\S+$",
                    message = "Liên kết phải bắt đầu bằng http:// hoặc https://")
            String fileUrl,
            String note,
            Long milestoneId) {
    }

    public record DeliverableReviewRequest(
            @NotNull WorkProjectDeliverable.ReviewStatus reviewStatus,
            String reviewNote) {
    }
}
