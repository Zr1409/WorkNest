package com.backend.repository;

import com.backend.entity.child.project.WorkProjectTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WorkProjectTaskRepository extends JpaRepository<WorkProjectTask, Long> {
    List<WorkProjectTask> findByWorkProject_IdOrderBySortOrderAscIdAsc(Long workProjectId);
    List<WorkProjectTask> findByWorkProject_IdAndMilestone_Id(Long projectId, Long milestoneId);
    long countByWorkProject_Id(Long workProjectId);
    long countByWorkProject_IdAndStatus(Long workProjectId, WorkProjectTask.Status status);
}
