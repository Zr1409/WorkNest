package com.backend.repository;

import com.backend.entity.child.project.WorkProjectStatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WorkProjectStatusHistoryRepository extends JpaRepository<WorkProjectStatusHistory, Long> {
    List<WorkProjectStatusHistory> findByWorkProject_IdOrderByChangedAtAsc(Long workProjectId);

}
