package com.backend.repository;

import com.backend.entity.child.project.WorkProjectPause;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
public interface WorkProjectPauseRepository extends JpaRepository<WorkProjectPause, Long> {
    List<WorkProjectPause> findByWorkProject_IdOrderByPausedAtAsc(Long workProjectId);
    Optional<WorkProjectPause> findFirstByWorkProject_IdAndResumedAtIsNullOrderByPausedAtDesc(Long workProjectId);
}
