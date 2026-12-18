package com.backend.entity.child.job;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/** Mốc thanh toán dự kiến của tin tuyển dụng (bảng job_milestones). */
@Entity
@Table(name = "job_milestones")
@Getter
@Setter
@NoArgsConstructor
public class JobMilestone extends AbstractEntity<Long> {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "percent", columnDefinition = "TINYINT UNSIGNED")
    private Integer percent;

    @Column(name = "amount", precision = 20, scale = 2)
    private BigDecimal amount;

    @Column(name = "duration_days")
    private Integer durationDays;
}
