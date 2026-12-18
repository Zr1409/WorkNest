package com.backend.repository;

import com.backend.entity.child.project.WorkProjectMilestone;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WorkProjectMilestoneRepository extends JpaRepository<WorkProjectMilestone, Long> {
    List<WorkProjectMilestone> findByWorkProject_IdOrderBySortOrderAscIdAsc(Long workProjectId);
    long countByWorkProject_IdAndStatusNot(Long workProjectId, WorkProjectMilestone.Status status);
}
