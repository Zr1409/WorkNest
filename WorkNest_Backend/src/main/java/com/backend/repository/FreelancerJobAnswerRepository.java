package com.backend.repository;

import com.backend.entity.child.job.FreelancerJobAnswer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FreelancerJobAnswerRepository extends JpaRepository<FreelancerJobAnswer, Long> {
    List<FreelancerJobAnswer> findByFreelancerJob_Id(Long freelancerJobId);
}
