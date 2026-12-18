package com.backend.repository;

import com.backend.entity.child.job.JobMilestone;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JobMilestoneRepository extends JpaRepository<JobMilestone, Long> {
    List<JobMilestone> findByJob_IdOrderBySortOrderAscIdAsc(Long jobId);
}
