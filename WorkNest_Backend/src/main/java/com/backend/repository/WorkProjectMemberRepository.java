package com.backend.repository;

import com.backend.entity.child.project.WorkProjectMember;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface WorkProjectMemberRepository extends JpaRepository<WorkProjectMember, Long> {
    List<WorkProjectMember> findByWorkProject_IdAndLeftAtIsNull(Long workProjectId);
    boolean existsByWorkProject_IdAndUser_IdAndLeftAtIsNull(Long workProjectId, Long userId);
}
