package com.backend.repository;

import com.backend.entity.child.i18n.TextTranslation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TextTranslationRepository extends JpaRepository<TextTranslation, Long> {
    List<TextTranslation> findByLang(String lang);
}
