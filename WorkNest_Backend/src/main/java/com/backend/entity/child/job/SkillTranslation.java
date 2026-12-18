package com.backend.entity.child.job;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Bản dịch tên kỹ năng theo ngôn ngữ. */
@Entity
@Table(name = "skill_translations")
@Getter
@Setter
@NoArgsConstructor
public class SkillTranslation extends AbstractEntity<Long> {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "skill_id", nullable = false)
    private Skill skill;

    @Column(name = "lang", nullable = false, length = 10)
    private String lang;

    @Column(name = "name", nullable = false)
    private String name;
}
