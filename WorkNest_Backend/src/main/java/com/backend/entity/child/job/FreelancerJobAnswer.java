package com.backend.entity.child.job;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/** Câu trả lời câu hỏi sàng lọc của ứng viên (bảng freelancer_job_answers). */
@Entity
@Table(name = "freelancer_job_answers")
@Getter
@Setter
@NoArgsConstructor
public class FreelancerJobAnswer extends AbstractEntity<Long> {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "freelancer_job_id", nullable = false)
    private FreelancerJob freelancerJob;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private JobScreeningQuestion question;

    @Column(name = "answer", nullable = false, columnDefinition = "TEXT")
    private String answer;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
