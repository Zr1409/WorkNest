package com.backend.repository;

import com.backend.entity.child.project.WorkProjectExtension;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WorkProjectExtensionRepository extends JpaRepository<WorkProjectExtension, Long> {
    List<WorkProjectExtension> findByWorkProject_IdOrderByRequestedAtDesc(Long workProjectId);
    boolean existsByWorkProject_IdAndStatus(Long workProjectId, WorkProjectExtension.Status status);
}
