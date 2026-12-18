package com.backend.entity.child.project;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
/** Một lần tạm dừng dự án; khoảng [pausedAt, resumedAt] không tính vào thời gian thực hiện. */
@Entity
@Table(name = "work_project_pauses")
@Getter
@Setter
@NoArgsConstructor
public class WorkProjectPause extends AbstractEntity<Long> {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "work_project_id", nullable = false)
    private WorkProject workProject;

    @Column(name = "paused_at", nullable = false)
    private LocalDateTime pausedAt;

    @Column(name = "resumed_at")
    private LocalDateTime resumedAt;

    @Column(name = "reason", length = 500)
    private String reason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "paused_by")
    private User pausedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resumed_by")
    private User resumedBy;
}
