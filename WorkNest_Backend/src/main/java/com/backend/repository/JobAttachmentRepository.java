package com.backend.repository;

import com.backend.entity.child.job.JobAttachment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JobAttachmentRepository extends JpaRepository<JobAttachment, Long> {
    List<JobAttachment> findByJob_IdOrderByIdAsc(Long jobId);
}
