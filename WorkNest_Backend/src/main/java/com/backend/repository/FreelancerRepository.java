package com.backend.repository;

import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.job.Category;
import com.backend.enums.StatusAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FreelancerRepository extends JpaRepository<Freelancer,Long> {
    public Optional<Freelancer> findByUserId(Long userId);

    /** Khóa dòng freelancer tới hết transaction (xếp hàng việc tạo bản ghi freelancer_job cho cùng người). */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT f FROM Freelancer f WHERE f.id = :id")
    Optional<Freelancer> findForUpdateById(@Param("id") Long id);
    public Long countByCategoryId(Long categoryId);
    List<Freelancer> findByCategory(Category category);
    /*@Query("SELECT f FROM Freelancer f WHERE f.category.id = :categoryId")
    List<Freelancer> findByCategoryId(@Param("categoryId") Long categoryId);*/
    @Query("SELECT f FROM Freelancer f " +
            "JOIN f.user u " +
            "JOIN u.account a " +
            "WHERE f.category.id = :categoryId " +
            "AND a.status <> :bannedStatus")
    List<Freelancer> findActiveFreelancersByCategoryId(
            @Param("categoryId") Long categoryId,
            @Param("bannedStatus") StatusAccount bannedStatus);

}
