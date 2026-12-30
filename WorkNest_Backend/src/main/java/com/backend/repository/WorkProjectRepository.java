package com.backend.repository;

import com.backend.entity.child.project.WorkProject;
import com.backend.enums.WorkProjectStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface WorkProjectRepository extends JpaRepository<WorkProject, Long> {

    boolean existsByJob_IdAndDeletedAtIsNull(Long jobId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM WorkProject p WHERE p.id = :id AND p.deletedAt IS NULL")
    Optional<WorkProject> findForMilestoneUpdate(@Param("id") Long id);

    @EntityGraph(attributePaths = {"job", "client", "client.user", "freelancer", "freelancer.user"})
    @Query("SELECT p FROM WorkProject p WHERE p.id = :id AND p.deletedAt IS NULL")
    Optional<WorkProject> findDetailById(@Param("id") Long id);

    @EntityGraph(attributePaths = {"job", "client", "client.user", "freelancer", "freelancer.user"})
    @Query("""
            SELECT p FROM WorkProject p
            WHERE p.deletedAt IS NULL
              AND (:clientId IS NULL OR p.client.id = :clientId)
              AND (:freelancerId IS NULL OR p.freelancer.id = :freelancerId)
              AND (:anyStatus = true OR p.status IN :statuses)
              AND (:keyword IS NULL OR LOWER(p.title) LIKE LOWER(CONCAT('%', :keyword, '%'))
                                     OR LOWER(p.code) LIKE LOWER(CONCAT('%', :keyword, '%')))
            """)
    Page<WorkProject> search(@Param("clientId") Long clientId,
                             @Param("freelancerId") Long freelancerId,
                             @Param("anyStatus") boolean anyStatus,
                             @Param("statuses") Collection<WorkProjectStatus> statuses,
                             @Param("keyword") String keyword,
                             Pageable pageable);

    boolean existsByFreelancerJob_Id(Long freelancerJobId);

    /** Hồ sơ ứng tuyển có dự án (chưa xóa) mà chưa ở trạng thái {@code status} hay không. */
    @Query("SELECT COUNT(p) > 0 FROM WorkProject p WHERE p.freelancerJob.id = :freelancerJobId"
            + " AND p.deletedAt IS NULL AND p.status <> :status")
    boolean existsByFreelancerJobAndStatusNot(@Param("freelancerJobId") Long freelancerJobId,
                                              @Param("status") WorkProjectStatus status);

    /** Dự án chưa bắt đầu mà đã qua hạn dự kiến -> đánh dấu EXPIRED. */
    @Query("SELECT p FROM WorkProject p WHERE p.deletedAt IS NULL AND p.status = :status AND p.plannedEndDate < :now")
    List<WorkProject> findByStatusAndPlannedEndBefore(@Param("status") WorkProjectStatus status,
                                                      @Param("now") LocalDateTime now);

    long countByDeletedAtIsNullAndStatus(WorkProjectStatus status);
}
