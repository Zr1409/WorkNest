package com.backend.entity.child.project;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
/** Công việc cần hoàn thành trong dự án. */
@Entity
@Table(name = "work_project_tasks")
@Getter
@Setter
@NoArgsConstructor
public class WorkProjectTask extends AbstractEntity<Long> {
    public enum Status { TODO, IN_PROGRESS, IN_REVIEW, DONE }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "work_project_id", nullable = false)
    private WorkProject workProject;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "milestone_id")
    private WorkProjectMilestone milestone;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assignee_user_id")
    private User assignee;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private Status status = Status.TODO;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Column(name = "due_date")
    private LocalDateTime dueDate;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @org.hibernate.annotations.UpdateTimestamp

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
