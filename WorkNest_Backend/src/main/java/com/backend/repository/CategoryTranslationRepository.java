package com.backend.repository;

import com.backend.entity.child.job.CategoryTranslation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CategoryTranslationRepository extends JpaRepository<CategoryTranslation, Long> {
    List<CategoryTranslation> findByLang(String lang);
}
