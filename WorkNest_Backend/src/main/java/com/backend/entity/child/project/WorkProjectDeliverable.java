package com.backend.entity.child.project;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
/** Sản phẩm bàn giao và kết quả nghiệm thu. */
@Entity
@Table(name = "work_project_deliverables")
@Getter
@Setter
@NoArgsConstructor
public class WorkProjectDeliverable extends AbstractEntity<Long> {
    public enum ReviewStatus { PENDING, ACCEPTED, REVISION_REQUESTED, REJECTED }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "work_project_id", nullable = false)
    private WorkProject workProject;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "milestone_id")
    private WorkProjectMilestone milestone;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "file_url", length = 1000)
    private String fileUrl;

    @Column(name = "note", columnDefinition = "TEXT")
    private String note;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "submitted_by", nullable = false)
    private User submittedBy;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private LocalDateTime submittedAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "review_status", nullable = false)
    private ReviewStatus reviewStatus = ReviewStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "review_note", columnDefinition = "TEXT")
    private String reviewNote;
}
