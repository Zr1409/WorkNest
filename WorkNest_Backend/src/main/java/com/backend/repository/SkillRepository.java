package com.backend.repository;

import com.backend.dto.response.job.SkillDTOResponse;
import com.backend.entity.child.job.Skill;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface SkillRepository extends JpaRepository<Skill, Long> {
    // Count each association independently so a skill used on both sides is not counted twice.
    @Query("""
            SELECT new com.backend.dto.response.job.SkillDTOResponse(
                s.id, s.skillName,
                (SELECT COUNT(f) FROM FreelancerSkill f WHERE f.skill = s),
                (SELECT COUNT(j) FROM JobSkill j WHERE j.skill = s))
            FROM Skill s ORDER BY s.id
            """)
    List<SkillDTOResponse> findAllWithUsageCounts();
}
