package com.backend.entity.child.job;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Bản dịch tên danh mục theo ngôn ngữ (vi, en, ko, ja, zhcn). */
@Entity
@Table(name = "category_translations")
@Getter
@Setter
@NoArgsConstructor
public class CategoryTranslation extends AbstractEntity<Long> {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(name = "lang", nullable = false, length = 10)
    private String lang;

    @Column(name = "title", nullable = false, length = 150)
    private String title;

    @Column(name = "description", length = 500)
    private String description;
}
