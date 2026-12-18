package com.backend.entity.child.job;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Câu hỏi sàng lọc ứng viên của tin tuyển dụng (bảng job_screening_questions). */
@Entity
@Table(name = "job_screening_questions")
@Getter
@Setter
@NoArgsConstructor
public class JobScreeningQuestion extends AbstractEntity<Long> {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_id", nullable = false)
    private Job job;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Column(name = "question", nullable = false, length = 500)
    private String question;

    @Column(name = "required", nullable = false)
    private Boolean required = true;
}
