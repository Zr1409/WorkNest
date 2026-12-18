package com.backend.repository;

import com.backend.entity.child.admin.VoucherPackageTranslation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VoucherPackageTranslationRepository extends JpaRepository<VoucherPackageTranslation, Long> {
    List<VoucherPackageTranslation> findByLang(String lang);
}
