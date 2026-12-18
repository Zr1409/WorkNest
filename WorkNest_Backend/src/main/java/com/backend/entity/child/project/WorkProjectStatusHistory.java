package com.backend.entity.child.project;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
/** Lịch sử thay đổi trạng thái dự án thực tế. */
@Entity
@Table(name = "work_project_status_history")
@Getter
@Setter
@NoArgsConstructor
public class WorkProjectStatusHistory extends AbstractEntity<Long> {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "work_project_id", nullable = false)
    private WorkProject workProject;

    @Column(name = "from_status", length = 30)
    private String fromStatus;

    @Column(name = "to_status", nullable = false, length = 30)
    private String toStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "changed_by")
    private User changedBy;

    @Column(name = "reason", length = 500)
    private String reason;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "changed_at", nullable = false, updatable = false)
    private LocalDateTime changedAt;
}
