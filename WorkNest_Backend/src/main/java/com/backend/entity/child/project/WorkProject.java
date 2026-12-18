package com.backend.entity.child.project;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.job.FreelancerJob;
import com.backend.entity.child.job.Job;
import com.backend.enums.WorkProjectStatus;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;

/**
 * Dự án thực tế giữa Client và Freelancer (bảng work_projects, migration V3).
 * Khác với {@code Project} (dự án trong portfolio) và {@code Job} (tin tuyển dụng).
 *
 * <p>Mọi mốc thời gian lưu theo giờ máy chủ (UTC khuyến nghị); các phép tính thời gian
 * nhận tham số {@code now} để dễ kiểm thử và thống nhất múi giờ.
 */
@Entity
@Table(name = "work_projects")
@Getter
@Setter
@NoArgsConstructor
public class WorkProject extends AbstractEntity<Long> {

    public enum Priority { LOW, MEDIUM, HIGH, URGENT }

    public enum PaymentType { FULL, HOURLY, MILESTONE }

    @Column(name = "code", nullable = false, length = 20, unique = true)
    private String code;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "freelancer_job_id", unique = true)
    private FreelancerJob freelancerJob;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "client_id", nullable = false)
    private Client client;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "freelancer_id", nullable = false)
    private Freelancer freelancer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "manager_user_id")
    private User manager;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "overview", columnDefinition = "TEXT")
    private String overview;

    @Column(name = "objectives", columnDefinition = "TEXT")
    private String objectives;

    @Column(name = "scope_of_work", columnDefinition = "TEXT")
    private String scopeOfWork;

    @Column(name = "requirements", columnDefinition = "TEXT")
    private String requirements;

    @Column(name = "technologies", length = 500)
    private String technologies;

    @Column(name = "deliverables_summary", columnDefinition = "TEXT")
    private String deliverablesSummary;

    @Column(name = "acceptance_criteria", columnDefinition = "TEXT")
    private String acceptanceCriteria;

    @Enumerated(EnumType.STRING)
    @Column(name = "priority", nullable = false)
    private Priority priority = Priority.MEDIUM;

    @Column(name = "budget", nullable = false, precision = 20, scale = 2)
    private BigDecimal budget = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_type", nullable = false)
    private PaymentType paymentType = PaymentType.FULL;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private WorkProjectStatus status = WorkProjectStatus.NOT_STARTED;

    @Column(name = "progress_percent", nullable = false)
    private Integer progressPercent = 0;

    @Column(name = "start_date")
    private LocalDateTime startDate;

    @Column(name = "planned_end_date")
    private LocalDateTime plannedEndDate;

    @Column(name = "original_end_date")
    private LocalDateTime originalEndDate;

    @Column(name = "actual_end_date")
    private LocalDateTime actualEndDate;

    @Column(name = "paused_at")
    private LocalDateTime pausedAt;

    @Column(name = "total_paused_seconds", nullable = false)
    private Long totalPausedSeconds = 0L;

    @Column(name = "extension_count", nullable = false)
    private Integer extensionCount = 0;

    @Column(name = "accepted_at")
    private LocalDateTime acceptedAt;

    @Column(name = "cancelled_reason", length = 500)
    private String cancelledReason;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @org.hibernate.annotations.UpdateTimestamp

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version = 0L;

    // ------------------------------------------------------------------ tính toán thời gian

    /** Tổng thời gian tạm dừng tính đến {@code now}, gồm cả lần tạm dừng đang diễn ra. */
    public Duration pausedDuration(LocalDateTime now) {
        long seconds = totalPausedSeconds == null ? 0 : totalPausedSeconds;
        if (pausedAt != null && now.isAfter(pausedAt)) {
            seconds += Duration.between(pausedAt, now).getSeconds();
        }
        return Duration.ofSeconds(seconds);
    }

    /**
     * Thời gian thực hiện thực tế: từ lúc bắt đầu đến lúc kết thúc (hoặc {@code now}),
     * TRỪ các khoảng tạm dừng.
     */
    public Duration elapsedWorkingDuration(LocalDateTime now) {
        if (startDate == null) return Duration.ZERO;
        LocalDateTime end = actualEndDate != null ? actualEndDate : now;
        if (!end.isAfter(startDate)) return Duration.ZERO;
        Duration total = Duration.between(startDate, end).minus(pausedDuration(end));
        return total.isNegative() ? Duration.ZERO : total;
    }

    /**
     * Thời gian còn lại đến hạn. Khi đang tạm dừng, đồng hồ đứng yên tại thời điểm tạm dừng.
     * Âm nghĩa là đã quá hạn. {@code null} nếu chưa có hạn.
     */
    public Duration remainingDuration(LocalDateTime now) {
        if (plannedEndDate == null || status == null || status.isTerminal()) return null;
        LocalDateTime reference = (status == WorkProjectStatus.PAUSED && pausedAt != null) ? pausedAt : now;
        return Duration.between(reference, plannedEndDate);
    }

    /** Quá hạn: chưa kết thúc, đang chạy (không tính tạm dừng) và đã qua hạn. */
    public boolean isOverdue(LocalDateTime now) {
        Duration remaining = remainingDuration(now);
        return remaining != null && status != WorkProjectStatus.PAUSED && remaining.isNegative();
    }
}
