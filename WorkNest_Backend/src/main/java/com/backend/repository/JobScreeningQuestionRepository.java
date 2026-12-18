package com.backend.repository;

import com.backend.entity.child.job.JobScreeningQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JobScreeningQuestionRepository extends JpaRepository<JobScreeningQuestion, Long> {
    List<JobScreeningQuestion> findByJob_IdOrderBySortOrderAscIdAsc(Long jobId);
}
