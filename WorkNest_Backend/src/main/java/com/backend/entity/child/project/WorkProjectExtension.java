package com.backend.entity.child.project;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
/** Yêu cầu gia hạn dự án. */
@Entity
@Table(name = "work_project_extensions")
@Getter
@Setter
@NoArgsConstructor
public class WorkProjectExtension extends AbstractEntity<Long> {
    public enum Status { PENDING, APPROVED, REJECTED }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "work_project_id", nullable = false)
    private WorkProject workProject;

    @Column(name = "previous_end_date", nullable = false)
    private LocalDateTime previousEndDate;

    @Column(name = "new_end_date", nullable = false)
    private LocalDateTime newEndDate;

    @Column(name = "reason", length = 500)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private Status status = Status.PENDING;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "requested_by", nullable = false)
    private User requestedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "decided_by")
    private User decidedBy;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "requested_at", nullable = false, updatable = false)
    private LocalDateTime requestedAt;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;
}
