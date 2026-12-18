package com.backend.repository;

import com.backend.entity.child.account.client.Company;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompanyRepository extends JpaRepository<Company, Long> {
    Optional<Company> getCompanyByClientId(Long aLong);

    /** Lấy công ty của nhiều client trong một truy vấn (tránh N+1 ở danh sách việc làm). */
    java.util.List<Company> findByClientIdIn(java.util.Collection<Long> clientIds);
    List<Company> findByClientId(Long clientId);
}
