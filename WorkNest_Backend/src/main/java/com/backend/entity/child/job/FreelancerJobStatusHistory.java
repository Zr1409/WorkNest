package com.backend.entity.child.job;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
/** Lịch sử xử lý hồ sơ ứng tuyển. */
@Entity
@Table(name = "freelancer_job_status_history")
@Getter
@Setter
@NoArgsConstructor
public class FreelancerJobStatusHistory extends AbstractEntity<Long> {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "freelancer_job_id", nullable = false)
    private FreelancerJob freelancerJob;

    @Column(name = "from_status", length = 20)
    private String fromStatus;

    @Column(name = "to_status", nullable = false, length = 20)
    private String toStatus;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "changed_by")
    private User changedBy;

    @Column(name = "note", length = 500)
    private String note;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "changed_at", nullable = false, updatable = false)
    private LocalDateTime changedAt;
}
