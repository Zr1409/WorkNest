package com.backend.entity.child.i18n;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Từ điển dịch nội dung theo câu gốc tiếng Việt (bảng text_translations).
 * Khóa tra cứu là SHA-256 của câu gốc: sửa câu gốc thì bản dịch cũ tự hết hiệu lực.
 */
@Entity
@Table(name = "text_translations")
@Getter
@Setter
@NoArgsConstructor
public class TextTranslation extends AbstractEntity<Long> {

    @Column(name = "source_hash", nullable = false, length = 64)
    private String sourceHash;

    @Column(name = "lang", nullable = false, length = 10)
    private String lang;

    @Column(name = "source_text", nullable = false, columnDefinition = "TEXT")
    private String sourceText;

    @Column(name = "translated_text", nullable = false, columnDefinition = "TEXT")
    private String translatedText;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
