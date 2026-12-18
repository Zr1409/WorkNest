package com.backend.repository;

import com.backend.entity.child.project.WorkProjectDeliverable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WorkProjectDeliverableRepository extends JpaRepository<WorkProjectDeliverable, Long> {
    List<WorkProjectDeliverable> findByWorkProject_IdOrderBySubmittedAtDesc(Long workProjectId);

}
