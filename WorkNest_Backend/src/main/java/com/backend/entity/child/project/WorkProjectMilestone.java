package com.backend.entity.child.project;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
/** Milestone của dự án. */
@Entity
@Table(name = "work_project_milestones")
@Getter
@Setter
@NoArgsConstructor
public class WorkProjectMilestone extends AbstractEntity<Long> {
    public enum Status { PENDING, IN_PROGRESS, SUBMITTED, APPROVED, REJECTED }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "work_project_id", nullable = false)
    private WorkProject workProject;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Column(name = "amount", nullable = false, precision = 20, scale = 2)
    private BigDecimal amount = BigDecimal.ZERO;

    @Column(name = "due_date")
    private LocalDateTime dueDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private Status status = Status.PENDING;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @org.hibernate.annotations.UpdateTimestamp

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
